import { inngest } from "@/inngest/client";
import { executeTool } from "@/lib/composio";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { updateDashboardMetrics } from "@/repositories/metrics";
import { replaceBlockedItems } from "@/repositories/blockers";
import { upsertTeamActivity } from "@/repositories/activity";
import { detectStalePRs, detectBlockedTickets, detectBlockedFromSlack } from "@/services/blockers";
import { validateBlockersWithAI, deduplicateBlockers, semanticDeduplicateBlockers, summarizeBlockers } from "@/services/blockerValidation";
import { aggregatePRCounts, aggregateTicketCounts, computeTrend, buildTeamActivity, computeUpcomingCycleMetrics } from "@/services/dashboard";

// Composio LINEAR_LIST_LINEAR_ISSUES returns state as { name } only — match terminal states by name
const TERMINAL_STATE_NAMES = /^(done|completed?|cancelled?|duplicate)$/i;

export const dashboardSync = inngest.createFunction(
  { id: "dashboard-sync" },
  [{ cron: "*/15 * * * *" }, { event: "dashboard/sync" }],
  async ({ step }) => {

    // Step 1: Gather — all external API calls, parallel where possible
    const data = await step.run("gather-external-data", async () => {
      const config = await getTeamConfig();
      const engineers = await getEngineers();
      const entityId = config.composio_connection_id!;

      // GitHub PRs (all repos) + Linear issues + Linear states + cycles — all independent, run in parallel
      const [prsByRepo, linearIssuesRaw, linearStatesRaw, linearCyclesRaw] = await Promise.all([
        Promise.all(
          config.github_repos.map((repo) =>
            executeTool("GITHUB_LIST_PULL_REQUESTS", {
              owner: config.github_org,
              repo,
              state: "all",
            }, entityId).then(
              (r) => ({ repo, prs: (r as { data?: { pull_requests?: unknown[] } }).data?.pull_requests ?? [] })
            )
          )
        ),
        executeTool("LINEAR_LIST_LINEAR_ISSUES", { team_id: config.linear_team_id }, entityId)
          .then((r) => (r as { data?: { issues?: unknown[] } }).data?.issues ?? []),
        executeTool("LINEAR_LIST_LINEAR_STATES", { team_id: config.linear_team_id }, entityId)
          .then((r) => (r as { data?: { states?: unknown[] } }).data?.states ?? []),
        // LINEAR_GET_CYCLES_BY_TEAM_ID omits startsAt and issues — use GraphQL instead
        executeTool("LINEAR_RUN_QUERY_OR_MUTATION", {
          query: `{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } }, startsAt: { gt: "${new Date().toISOString()}" } }) { nodes { name startsAt endsAt issues { nodes { id estimate } } } } }`,
        }, entityId),
      ]);

      // Open PRs with their repo tracked — needed for reviews fetch
      const openPRsWithRepo = prsByRepo.flatMap(({ repo, prs }) =>
        (prs as { state: string; number: number }[])
          .filter((pr) => pr.state === "open")
          .map((pr) => ({ ...pr, _repo: repo }))
      );

      // Reviews depend on open PR list — fetch after
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const [reviews, slackMessagesRaw] = await Promise.all([
        Promise.all(
          openPRsWithRepo.map((pr) =>
            executeTool("GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST", {
              owner: config.github_org,
              repo: pr._repo,
              pull_number: pr.number,
            }, entityId).then(
              (r) => (r as { data?: { reviews?: unknown[] } }).data?.reviews ?? []
            )
          )
        ),
        executeTool("SLACK_SEARCH_MESSAGES", {
          query: `blocked OR delayed OR risk OR at-risk after:${yesterday}`,
          count: 20,
          channel_ids: config.slack_channel_ids,
        }, entityId),
      ]);

      const allPRs = prsByRepo.flatMap(({ prs }) => prs);

      return { config, engineers, allPRs, linearIssuesRaw, linearStatesRaw, linearCyclesRaw, openPRsWithRepo, reviews, slackMessagesRaw };
    });

    // Step 2: Detect + Validate + Summarize — find blockers, filter, dedup, then AI-describe
    const blockers = await step.run("detect-and-validate-blockers", async () => {
      const { config, engineers, openPRsWithRepo, reviews, linearIssuesRaw, linearStatesRaw, slackMessagesRaw } = data;

      // Build raw description map for AI summarization (Linear descriptions, used later)
      const rawDescriptions = new Map<string, string>();
      (linearIssuesRaw as { id: string; description?: string }[]).forEach((i) => {
        if (i.description) rawDescriptions.set(i.id, i.description);
      });

      const candidates = [
        ...detectStalePRs(openPRsWithRepo as never[], reviews as never[][], config.stale_pr_hours, engineers),
        ...detectBlockedTickets(linearIssuesRaw as never[], linearStatesRaw as never[], engineers),
        ...detectBlockedFromSlack(slackMessagesRaw, engineers),
      ];

      // Pass candidates through Claude to filter false positives from free-text sources
      const validated = await validateBlockersWithAI(candidates);
      // Regex deduplication: merge Slack entries that explicitly mention a ticket/PR identifier
      const deduped = deduplicateBlockers(validated);
      // Semantic deduplication: merge remaining Slack entries that describe the same blocker
      // without explicitly referencing the identifier
      const deduped2 = await semanticDeduplicateBlockers(deduped);
      // AI summarization: generate a plain-English description for each final blocker
      return summarizeBlockers(deduped2, rawDescriptions);
    });

    // Step 3: Aggregate + Write — pure TypeScript + Supabase, no external calls
    await step.run("aggregate-and-write", async () => {
      const { config, engineers, allPRs, linearIssuesRaw, linearStatesRaw, linearCyclesRaw, openPRsWithRepo } = data;

      const prMetrics = aggregatePRCounts([allPRs as never[]]);
      const ticketMetrics = aggregateTicketCounts(linearIssuesRaw as never[], linearStatesRaw as never[]);
      const prTrend = computeTrend(prMetrics.prs_merged_this_week, prMetrics.prs_merged_last_week);
      const ticketTrend = computeTrend(ticketMetrics.tickets_completed_this_week, ticketMetrics.tickets_completed_last_week);

      // Filter to open issues only — match terminal states by name since Composio omits type field
      const openIssues = (linearIssuesRaw as { state?: { name: string } }[])
        .filter((i) => !TERMINAL_STATE_NAMES.test(i.state?.name ?? ""));

      const activity = buildTeamActivity(openPRsWithRepo as never[], openIssues as never[], engineers);

      await Promise.all([
        updateDashboardMetrics({
          ...prMetrics,
          ...ticketMetrics,
          pr_trend: prTrend,
          ticket_trend: ticketTrend,
          blocked_count: blockers.length,
          ...computeUpcomingCycleMetrics(linearCyclesRaw),
        }),
        replaceBlockedItems(blockers),
        upsertTeamActivity(activity),
      ]);
    });
  }
);
