import { NextResponse } from "next/server";
import { executeTool } from "@/lib/composio";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { detectStalePRs, detectBlockedTickets } from "@/services/blockers";
import { aggregatePRCounts, aggregateTicketCounts, computeTrend, buildTeamActivity } from "@/services/dashboard";

export async function GET() {
  const config = await getTeamConfig();
  const engineers = await getEngineers();
  const entityId = config.composio_connection_id!;
  const repo = config.github_repos[0];

  // Fetch raw data
  const [prsRaw, linearIssuesRaw, linearStatesRaw] = await Promise.all([
    executeTool("GITHUB_LIST_PULL_REQUESTS", { owner: config.github_org, repo, state: "all" }, entityId),
    executeTool("LINEAR_RUN_QUERY_OR_MUTATION", {
      query: `{ issues(filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { id identifier title url updatedAt state { name } assignee { id name email } labels { nodes { name } } description relations { nodes { type relatedIssue { id identifier title state { name } } } } } } }`,
    }, entityId),
    executeTool("LINEAR_LIST_LINEAR_STATES", { team_id: config.linear_team_id }, entityId),
  ]);

  const allPRs = (prsRaw as { data?: { pull_requests?: never[] } }).data?.pull_requests ?? [];
  const issues = (linearIssuesRaw as { data?: { data?: { issues?: { nodes?: never[] } } } }).data?.data?.issues?.nodes ?? [];
  const linearStates = (linearStatesRaw as { data?: { states?: never[] } }).data?.states ?? [];

  const openPRs = allPRs.filter((pr: { state: string }) => pr.state === "open");
  const TERMINAL = /^(done|completed?|cancelled?|duplicate)$/i;
  const openIssues = issues.filter((i: { state?: { name: string } }) => !TERMINAL.test(i.state?.name ?? ""));

  const yesterday = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split("T")[0];

  const [reviewsPerPR, prCommentsPerPR, issueCommentsPerPR, commitsRaw, slackPresenceRaw] = await Promise.all([
    Promise.all(
      openPRs.map((pr: { number: number }) =>
        executeTool("GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST", {
          owner: config.github_org,
          repo,
          pull_number: pr.number,
        }, entityId).then((r) => (r as { data?: { reviews?: never[] } }).data?.reviews ?? [])
      )
    ),
    Promise.all(
      openPRs.map((pr: { number: number }) =>
        executeTool("GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST", {
          owner: config.github_org,
          repo,
          pull_number: pr.number,
        }, entityId).then((r) => (r as { data?: { comments?: never[] } }).data?.comments ?? [])
      )
    ),
    Promise.all(
      openPRs.map((pr: { number: number }) =>
        executeTool("GITHUB_LIST_ISSUE_COMMENTS", {
          owner: config.github_org,
          repo,
          issue_number: pr.number,
        }, entityId).then((r) => (r as { data?: { comments?: never[] } }).data?.comments ?? [])
      )
    ),
    executeTool("GITHUB_LIST_COMMITS", {
      owner: config.github_org,
      repo,
      since: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    }, entityId).then((r) => (r as { data?: { commits?: never[] } }).data?.commits ?? []),
    executeTool("SLACK_SEARCH_MESSAGES", {
      query: `after:${yesterday}`,
      count: 50,
      channel_ids: config.slack_channel_ids,
    }, entityId),
  ]);

  const slackPresenceMessages = (slackPresenceRaw as { data?: { messages?: { matches?: never[] } } })
    ?.data?.messages?.matches ?? [];

  // Run service functions
  const prCounts = aggregatePRCounts([allPRs]);
  const ticketCounts = aggregateTicketCounts(issues, linearStates);
  const prTrend = computeTrend(prCounts.prs_merged_this_week, prCounts.prs_merged_last_week);
  const ticketTrend = computeTrend(ticketCounts.tickets_completed_this_week, ticketCounts.tickets_completed_last_week);
  const stalePRs = detectStalePRs(openPRs, reviewsPerPR, config.stale_pr_hours, engineers);
  const blockedTickets = detectBlockedTickets(issues, linearStates, engineers);
  const teamActivity = buildTeamActivity(openPRs, openIssues, engineers, reviewsPerPR, prCommentsPerPR, issueCommentsPerPR, commitsRaw, slackPresenceMessages);

  // Debug: show issue states and dates
  const issueDebug = issues.map((issue: { title: string; state?: unknown; assignee?: unknown; updatedAt?: string; completedAt?: string }) => ({
    title: issue.title,
    state: issue.state,
    assignee: issue.assignee,
    updatedAt: issue.updatedAt,
    completedAt: issue.completedAt,
  }));

  return NextResponse.json({
    issue_debug: issueDebug,
    input: {
      total_prs: allPRs.length,
      open_prs: openPRs.length,
      total_issues: issues.length,
      linear_states: linearStates,
      engineers_loaded: engineers.length,
      stale_threshold_hours: config.stale_pr_hours,
    },
    pr_counts: { ...prCounts, trend: prTrend },
    ticket_counts: { ...ticketCounts, trend: ticketTrend },
    stale_prs: stalePRs,
    blocked_tickets: blockedTickets,
    team_activity: teamActivity,
  });
}
