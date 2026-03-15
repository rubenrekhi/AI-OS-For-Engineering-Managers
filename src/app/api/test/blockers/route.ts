import { NextResponse } from 'next/server';
import { executeTool } from '@/lib/composio';
import { getTeamConfig, getEngineers } from '@/repositories/team';
import { detectStalePRs, detectBlockedTickets, detectBlockedFromSlack } from '@/services/blockers';
import { validateBlockersWithAI, deduplicateBlockers, semanticDeduplicateBlockers, summarizeBlockers } from '@/services/blockerValidation';

export async function GET() {
  const config = await getTeamConfig();
  const engineers = await getEngineers();
  const entityId = config.composio_connection_id!;

  // Fetch the same data the cron uses
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const [prsByRepo, linearIssuesRaw, linearStatesRaw, slackMessagesRaw] = await Promise.all([
    Promise.all(
      config.github_repos.map((repo) =>
        executeTool('GITHUB_LIST_PULL_REQUESTS', { owner: config.github_org, repo, state: 'all' }, entityId)
          .then((r) => ({ repo, prs: (r as { data?: { pull_requests?: unknown[] } }).data?.pull_requests ?? [] }))
      )
    ),
    executeTool('LINEAR_LIST_LINEAR_ISSUES', { team_id: config.linear_team_id }, entityId)
      .then((r) => (r as { data?: { issues?: unknown[] } }).data?.issues ?? []),
    executeTool('LINEAR_LIST_LINEAR_STATES', { team_id: config.linear_team_id }, entityId)
      .then((r) => (r as { data?: { states?: unknown[] } }).data?.states ?? []),
    executeTool('SLACK_SEARCH_MESSAGES', {
      query: `blocked OR delayed OR risk OR at-risk after:${yesterday}`,
      count: 20,
      channel_ids: config.slack_channel_ids,
    }, entityId),
  ]);

  const openPRsWithRepo = prsByRepo.flatMap(({ repo, prs }) =>
    (prs as { state: string; number: number }[])
      .filter((pr) => pr.state === 'open')
      .map((pr) => ({ ...pr, _repo: repo }))
  );
  const reviews = await Promise.all(
    openPRsWithRepo.map((pr) =>
      executeTool('GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST', {
        owner: config.github_org,
        repo: pr._repo,
        pull_number: pr.number,
      }, entityId).then((r) => (r as { data?: { reviews?: unknown[] } }).data?.reviews ?? [])
    )
  );

  // Stage 1: raw candidates from all three detectors
  const candidates = [
    ...detectStalePRs(openPRsWithRepo as never[], reviews as never[][], config.stale_pr_hours, engineers),
    ...detectBlockedTickets(linearIssuesRaw as never[], linearStatesRaw as never[], engineers),
    ...detectBlockedFromSlack(slackMessagesRaw, engineers),
  ];

  // Stage 2: AI validation
  const validated = await validateBlockersWithAI(candidates);

  // Build raw description map for AI summarization
  const rawDescriptions = new Map<string, string>();
  (linearIssuesRaw as { id: string; description?: string }[]).forEach((i) => {
    if (i.description) rawDescriptions.set(i.id, i.description);
  });

  // Stage 3: regex deduplication — merge Slack entries that mention a ticket/PR identifier
  const deduped = deduplicateBlockers(validated);

  // Stage 4: semantic deduplication — merge remaining Slack entries describing the same blocker
  const deduped2 = await semanticDeduplicateBlockers(deduped);

  // Stage 5: AI summarization — generate plain-English description for each blocker
  const final = await summarizeBlockers(deduped2, rawDescriptions);

  return NextResponse.json({
    summary: {
      candidates: candidates.length,
      after_ai_validation: validated.length,
      after_regex_dedup: deduped.length,
      after_semantic_dedup: deduped2.length,
      final: final.length,
    },
    final: final.map((c) => ({
      source: c.source,
      identifier: c.identifier,
      title: c.title,
      description: c.description,
      slack_context: c.slack_context ?? null,
    })),
  });
}
