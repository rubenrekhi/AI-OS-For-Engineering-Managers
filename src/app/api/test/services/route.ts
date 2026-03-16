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

  // Fetch reviews for each open PR
  const reviewsPerPR = await Promise.all(
    openPRs.map((pr: { number: number }) =>
      executeTool("GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST", {
        owner: config.github_org,
        repo,
        pull_number: pr.number,
      }, entityId).then((r) => (r as { data?: { reviews?: never[] } }).data?.reviews ?? [])
    )
  );

  // Run service functions
  const prCounts = aggregatePRCounts([allPRs]);
  const ticketCounts = aggregateTicketCounts(issues, linearStates);
  const prTrend = computeTrend(prCounts.prs_merged_this_week, prCounts.prs_merged_last_week);
  const ticketTrend = computeTrend(ticketCounts.tickets_completed_this_week, ticketCounts.tickets_completed_last_week);
  const stalePRs = detectStalePRs(openPRs, reviewsPerPR, config.stale_pr_hours, engineers);
  const blockedTickets = detectBlockedTickets(issues, linearStates, engineers);
  const teamActivity = buildTeamActivity(openPRs, issues, engineers);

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
