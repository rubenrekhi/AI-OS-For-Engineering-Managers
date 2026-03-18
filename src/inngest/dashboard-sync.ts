import { inngest } from "@/inngest/client";
import {
  listPullRequests,
  listPRReviews,
  listPRComments,
  listIssueComments,
  listCommits,
  listLinearStates,
  runLinearQuery,
  searchSlackMessages,
  type GithubPR,
} from "@/utils/tools";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { updateDashboardMetrics } from "@/repositories/metrics";
import { replaceBlockedItems } from "@/repositories/blockers";
import { upsertTeamActivity } from "@/repositories/activity";
import { replaceActiveWork } from "@/repositories/active-work";
import { detectStalePRs, detectBlockedTickets, detectBlockedFromSlack } from "@/services/blockers";
import { validateBlockersWithAI, deduplicateBlockers, semanticDeduplicateBlockers, summarizeBlockers } from "@/services/blockerValidation";
import { aggregatePRCounts, aggregateTicketCounts, computeTrend, buildTeamActivity, buildActiveWorkItems, computeUpcomingCycleMetrics } from "@/services/dashboard";
import { computeEngineerDailyScores } from "@/services/engineers";
import { upsertDailyActivity, seedWeekDays } from "@/repositories/engineerDailyActivity";
import { getDaysToUpdate, getDayUTCBounds, getWeekdaysUTC, getWeekBounds } from "@/utils/dates";

// Issues in these states are considered resolved — used to filter terminal issues and relation targets.
const TERMINAL_STATE_NAMES = /^(done|completed?|cancelled?|duplicate)$/i;

export const dashboardSync = inngest.createFunction(
  { id: "dashboard-sync", concurrency: { limit: 1 } },
  [{ cron: "*/15 * * * *" }, { event: "dashboard/sync" }],
  async ({ step }) => {

    // Step 1: Fetch all external data — parallel where possible
    const data = await step.run("gather-external-data", async () => {
      const config = await getTeamConfig();
      const engineers = await getEngineers();
      const entityId = config.composio_connection_id!;

      // GitHub PRs (all repos), Linear issues (GraphQL for relations), states, and upcoming cycles — all independent
      const [prsByRepo, linearIssuesRaw, linearStatesRaw, linearCyclesRaw] = await Promise.all([
        Promise.all(
          config.github_repos.map((repo) =>
            listPullRequests(config.github_org, repo, { state: "all", per_page: 100, sort: "updated" }, entityId)
              .then((prs) => ({ repo, prs }))
          )
        ),
        runLinearQuery(
          `{ issues(first: 250, filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { id identifier title url updatedAt state { name } assignee { id name email } labels { nodes { name } } description relations { nodes { type relatedIssue { id identifier title state { name } } } } } } }`,
          entityId,
        ).then((r) => (r as { data?: { data?: { issues?: { nodes?: unknown[] } } } }).data?.data?.issues?.nodes ?? []),
        listLinearStates(config.linear_team_id, entityId),
        // LINEAR_GET_CYCLES_BY_TEAM_ID omits startsAt and issues — use GraphQL instead
        runLinearQuery(
          `{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } }, startsAt: { gt: "${new Date().toISOString()}" } }) { nodes { name startsAt endsAt issues { nodes { id estimate } } } } }`,
          entityId,
        ),
      ]);

      // Filter to open PRs with repo attached — needed for per-PR review fetches
      const openPRsWithRepo = prsByRepo.flatMap(({ repo, prs }) =>
        prs
          .filter((pr) => pr.state === "open")
          .map((pr) => ({ ...pr, _repo: repo }))
      );

      // 48h lookback (not 24h) — server runs UTC, so a 24h window misses messages from "yesterday" in EST
      const yesterday = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split("T")[0];
      const [reviews, prComments, issueComments, commitsRaw, slackMessagesRaw, slackPresenceRaw] = await Promise.all([
        Promise.all(
          openPRsWithRepo.map((pr) =>
            listPRReviews(config.github_org, pr._repo, pr.number, entityId)
          )
        ),
        Promise.all(
          openPRsWithRepo.map((pr) =>
            listPRComments(config.github_org, pr._repo, pr.number, entityId)
          )
        ),
        Promise.all(
          openPRsWithRepo.map((pr) =>
            listIssueComments(config.github_org, pr._repo, pr.number, entityId)
          )
        ),
        // Commits per repo — strongest "engineer is at keyboard" signal
        Promise.all(
          config.github_repos.map((repo) =>
            listCommits(config.github_org, repo, { since: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(), per_page: 100 }, entityId)
          )
        ).then((byRepo) => byRepo.flat()),
        searchSlackMessages({ query: `blocked OR delayed OR risk OR at-risk after:${yesterday}`, count: 20, channelIds: config.slack_channel_ids }, entityId),
        // Broader Slack fetch for presence — all messages in team channels, not just blocker-related
        searchSlackMessages({ query: `after:${yesterday}`, count: 50, channelIds: config.slack_channel_ids }, entityId),
      ]);

      const allPRs = prsByRepo.flatMap(({ prs }) => prs);

      return { config, engineers, allPRs, linearIssuesRaw, linearStatesRaw, linearCyclesRaw, openPRsWithRepo, reviews, prComments, issueComments, commitsRaw, slackMessagesRaw, slackPresenceRaw };
    });

    // Step 2: Detect blockers, filter false positives, deduplicate, then AI-summarize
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

      const validated = await validateBlockersWithAI(candidates);
      // Regex dedup: merge Slack entries that mention a ticket/PR identifier
      const deduped = deduplicateBlockers(validated);
      // Semantic dedup: catch identifier-free matches and drop resolved/bot-command messages
      const resolvedIssues = (linearIssuesRaw as { identifier: string; title: string; state?: { name: string } }[])
        .filter((i) => TERMINAL_STATE_NAMES.test(i.state?.name ?? ""))
        .map((i) => ({ identifier: i.identifier, title: i.title }));
      const deduped2 = await semanticDeduplicateBlockers(deduped, resolvedIssues);
      return summarizeBlockers(deduped2, rawDescriptions);
    });

    // Step 3: Aggregate metrics and write to Supabase — no external calls
    await step.run("aggregate-and-write", async () => {
      const { engineers, allPRs, linearIssuesRaw, linearStatesRaw, linearCyclesRaw, openPRsWithRepo, reviews, prComments, issueComments, commitsRaw, slackPresenceRaw } = data;

      const prMetrics = aggregatePRCounts([allPRs as never[]]);
      const ticketMetrics = aggregateTicketCounts(linearIssuesRaw as never[], linearStatesRaw as never[]);
      const prTrend = computeTrend(prMetrics.prs_merged_this_week, prMetrics.prs_merged_last_week);
      const ticketTrend = computeTrend(ticketMetrics.tickets_completed_this_week, ticketMetrics.tickets_completed_last_week);

      // Filter to open (non-terminal) issues for activity tracking
      const openIssues = (linearIssuesRaw as { state?: { name: string } }[])
        .filter((i) => !TERMINAL_STATE_NAMES.test(i.state?.name ?? ""));

      const slackPresenceMessages = slackPresenceRaw;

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

      const now = new Date();
      const isMonday = now.getUTCDay() === 1;
      const daysToUpdate = getDaysToUpdate(now);

      if (isMonday) {
        const tueFri = getWeekdaysUTC(getWeekBounds(now).start).slice(1);
        await seedWeekDays(tueFri, engineers.map((e) => e.id));
      }

      for (const date of daysToUpdate) {
        const { start: dayStart, end: dayEnd } = getDayUTCBounds(date);
        const scores = computeEngineerDailyScores(
          dayStart, dayEnd,
          allPRs as never[],
          commitsRaw as never[],
          reviews as never[][],
          prComments as never[][],
          issueComments as never[][],
          slackPresenceMessages as never[],
          linearIssuesRaw as never[],
          engineers,
        );
        await upsertDailyActivity(
          engineers.map((eng) => ({ engineer_id: eng.id, date, score: scores.get(eng.id) ?? 0 })),
        );
      }

      const activeWorkRows = buildActiveWorkItems(openIssues as never[], engineers);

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
        replaceActiveWork(activeWorkRows),
      ]);
    });
  }
);
