import { inngest } from "@/inngest/client";
import {
  listPullRequests,
  listPRReviews,
  listLinearStates,
  runLinearQuery,
  getLinearIssueComments,
  searchSlackMessages,
} from "@/utils/tools";
import { claude, MODEL_ID } from "@/lib/ai";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { updateWeeklyReport } from "@/repositories/reports";
import { buildSummarySystemPrompt, getReportingPeriod, formatGatheredData } from "@/services/summary";
import { WeeklyReportSchema } from "@/types/schemas";
import { generateText, Output } from "ai";

export const generateSummary = inngest.createFunction(
  {
    id: "generate-summary",
    onFailure: async ({ event, error }: { event: any; error: any }) => {
      const reportId = event.data.event.data.reportId as string;
      await updateWeeklyReport(reportId, {
        status: "failed",
        error_message: (error as { message?: string }).message ?? String(error),
      });
    },
  },
  { event: "summary/generate" },
  async ({ event, step }) => {
    const { reportId, startedAt } = event.data as { reportId: string; startedAt: number };

    // Step 1: Gather all external data
    const gathered = await step.run("gather-data", async () => {
      const config = await getTeamConfig();
      const engineers = await getEngineers();
      const entityId = config.composio_connection_id!;

      // 48h lookback — server runs UTC, so 24h window misses EST "yesterday"
      const yesterday = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split("T")[0];

      // Batch 1: all independent — GitHub PRs, Linear states/issues/cycles, Slack
      const [prsByRepo, linearStates, linearIssues, linearCycles, slackMessages] = await Promise.all([
        Promise.all(
          config.github_repos.map((repo) =>
            listPullRequests(config.github_org, repo, { state: "all" }, entityId)
          )
        ),
        listLinearStates(config.linear_team_id, entityId),
        runLinearQuery(
          `{ issues(filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { id identifier title url updatedAt state { id name } assignee { id name } cycle { id } } } }`,
          entityId,
        ).then((r) => (r as { data?: { data?: { issues?: { nodes?: unknown[] } } } }).data?.data?.issues?.nodes ?? []),
        // Pass raw result — formatGatheredData handles unwrapping via linearCycles?.data?.data?.cycles?.nodes
        runLinearQuery(
          `{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { name number startsAt endsAt } } }`,
          entityId,
        ),
        searchSlackMessages({ query: `blocked OR delayed OR risk after:${yesterday}`, count: 20, channelIds: config.slack_channel_ids }, entityId),
      ]);

      // Compute open PRs with _repo attached for batch 2 review fetches
      const openPRs = prsByRepo.flatMap((prs, idx) =>
        prs
          .filter((pr) => pr.state === "open")
          .map((pr) => ({ ...pr, _repo: config.github_repos[idx] }))
      );

      // Batch 2: reviews per open PR; review requests derived from PR data (no extra API call)
      const reviews = await Promise.all(
        openPRs.map((pr) =>
          listPRReviews(config.github_org, pr.head?.repo?.name ?? pr._repo, pr.number, entityId)
        )
      );

      // GITHUB_LIST_REVIEW_REQUESTS_FOR_A_PULL_REQUEST does not exist — derive from PR data directly
      const reviewRequests = openPRs.map(
        (pr) => (pr as { requested_reviewers?: unknown[] }).requested_reviewers ?? []
      );

      // Batch 3: fetch comments for issues in a "blocked" state
      const blockedIssues = (linearIssues as { state?: { name?: string } }[]).filter(
        (i) => /\bblocked\b/i.test(i.state?.name ?? "")
      );

      const blockedComments = await Promise.all(
        (blockedIssues as { id: string }[]).map((issue) =>
          getLinearIssueComments(issue.id, entityId)
        )
      );

      return {
        config,
        engineers,
        prsByRepo,
        linearStates,
        linearIssues,
        linearCycles,
        slackMessages,
        openPRs,
        reviews,
        reviewRequests,
        blockedIssues,
        blockedComments,
      };
    });

    // Step 2: Synthesize gathered data into a structured report with Claude
    const report = await step.run("synthesize-with-claude", async () => {
      const systemPrompt = buildSummarySystemPrompt(gathered.config);
      const period = getReportingPeriod();
      const result = await generateText({
        model: claude,
        output: Output.object({ schema: WeeklyReportSchema }),
        system: systemPrompt,
        prompt: formatGatheredData({ ...gathered, period }),
      });
      return result.output;
    });

    // Step 3: Persist the completed report
    await step.run("store-result", async () => {
      await updateWeeklyReport(reportId, {
        report_data: report,
        status: "completed",
        model_used: MODEL_ID,
        generation_time_ms: Date.now() - startedAt,
      });
    });
  }
);
