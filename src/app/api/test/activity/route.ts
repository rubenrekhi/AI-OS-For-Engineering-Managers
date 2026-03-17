import { NextResponse } from 'next/server';
import { executeTool } from '@/lib/composio';
import { getTeamConfig, getEngineers } from '@/repositories/team';
import { buildTeamActivity } from '@/services/dashboard';

export async function GET() {
  const config = await getTeamConfig();
  const engineers = await getEngineers();
  const entityId = config.composio_connection_id!;

  const yesterday = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split('T')[0];

  // Fetch PRs, Linear issues, reviews, commits, and Slack presence — mirrors dashboard-sync
  const [prsByRepo, linearIssuesRaw] = await Promise.all([
    Promise.all(
      config.github_repos.map((repo) =>
        executeTool('GITHUB_LIST_PULL_REQUESTS', { owner: config.github_org, repo, state: 'all' }, entityId)
          .then((r) => ({ repo, prs: (r as { data?: { pull_requests?: unknown[] } }).data?.pull_requests ?? [] }))
      )
    ),
    executeTool('LINEAR_RUN_QUERY_OR_MUTATION', {
      query: `{ issues(filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { id updatedAt state { name } assignee { id name email } } } }`,
    }, entityId)
      .then((r) => (r as { data?: { data?: { issues?: { nodes?: unknown[] } } } }).data?.data?.issues?.nodes ?? []),
  ]);

  const openPRsWithRepo = prsByRepo.flatMap(({ repo, prs }) =>
    (prs as { state: string; number: number }[])
      .filter((pr) => pr.state === 'open')
      .map((pr) => ({ ...pr, _repo: repo }))
  );

  const TERMINAL = /^(done|completed?|cancelled?|duplicate)$/i;
  const openIssues = (linearIssuesRaw as { state?: { name: string } }[])
    .filter((i) => !TERMINAL.test(i.state?.name ?? ''));

  const [reviews, prComments, issueComments, commitsRaw, slackPresenceRaw] = await Promise.all([
    Promise.all(
      openPRsWithRepo.map((pr) =>
        executeTool('GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST', {
          owner: config.github_org,
          repo: pr._repo,
          pull_number: pr.number,
        }, entityId).then((r) => (r as { data?: { reviews?: unknown[] } }).data?.reviews ?? [])
      )
    ),
    Promise.all(
      openPRsWithRepo.map((pr) =>
        executeTool('GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST', {
          owner: config.github_org,
          repo: pr._repo,
          pull_number: pr.number,
        }, entityId).then((r) => (r as { data?: { comments?: unknown[] } }).data?.comments ?? [])
      )
    ),
    Promise.all(
      openPRsWithRepo.map((pr) =>
        executeTool('GITHUB_LIST_ISSUE_COMMENTS', {
          owner: config.github_org,
          repo: pr._repo,
          issue_number: pr.number,
        }, entityId).then((r) => (r as { data?: { comments?: unknown[] } }).data?.comments ?? [])
      )
    ),
    Promise.all(
      config.github_repos.map((repo) =>
        executeTool('GITHUB_LIST_COMMITS', {
          owner: config.github_org,
          repo,
          since: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
          per_page: 100,
        }, entityId).then((r) => (r as { data?: { commits?: unknown[] } }).data?.commits ?? [])
      )
    ).then((byRepo) => byRepo.flat()),
    executeTool('SLACK_SEARCH_MESSAGES', {
      query: `after:${yesterday}`,
      count: 50,
      channel_ids: config.slack_channel_ids,
    }, entityId),
  ]);

  const slackPresenceMessages = (slackPresenceRaw as { data?: { messages?: { matches?: unknown[] } } })
    ?.data?.messages?.matches ?? [];

  const activity = buildTeamActivity(
    openPRsWithRepo as never[],
    openIssues as never[],
    engineers,
    reviews as never[][],
    prComments as never[][],
    issueComments as never[][],
    commitsRaw as never[],
    slackPresenceMessages as never[],
  );

  return NextResponse.json({
    signals: {
      open_prs: openPRsWithRepo.length,
      open_issues: openIssues.length,
      reviews: reviews.flat().length,
      pr_comments: prComments.flat().length,
      issue_comments: issueComments.flat().length,
      commits: commitsRaw.length,
      slack_messages: slackPresenceMessages.length,
    },
    activity: activity.map((row) => ({
      name: row.display_name,
      open_prs: row.open_prs,
      open_tickets: row.open_tickets,
      last_activity_at: row.last_activity_at,
      last_activity_source: row.last_activity_source,
    })),
  });
}
