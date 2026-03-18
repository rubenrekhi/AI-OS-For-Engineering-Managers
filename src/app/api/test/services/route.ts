import { NextResponse } from "next/server";
import {
  listPullRequests,
  listPRReviews,
  listPRComments,
  listIssueComments,
  listCommits,
  listLinearStates,
  runLinearQuery,
  searchSlackMessages,
} from "@/utils/tools";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { detectStalePRs, detectBlockedTickets } from "@/services/blockers";
import { aggregatePRCounts, aggregateTicketCounts, computeTrend, buildTeamActivity } from "@/services/dashboard";

export async function GET() {
  const config = await getTeamConfig();
  const engineers = await getEngineers();
  const entityId = config.composio_connection_id!;
  const repo = config.github_repos[0];

  // Fetch raw data
  const [allPRs, linearIssuesRaw, linearStates] = await Promise.all([
    listPullRequests(config.github_org, repo, { state: "all" }, entityId),
    runLinearQuery(
      `{ issues(filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { id identifier title url updatedAt state { name } assignee { id name email } labels { nodes { name } } description relations { nodes { type relatedIssue { id identifier title state { name } } } } } } }`,
      entityId,
    ).then((r) => (r as { data?: { data?: { issues?: { nodes?: never[] } } } }).data?.data?.issues?.nodes ?? []),
    listLinearStates(config.linear_team_id, entityId),
  ]);

  const openPRs = allPRs.filter((pr) => pr.state === "open");
  const TERMINAL = /^(done|completed?|cancelled?|duplicate)$/i;
  const openIssues = (linearIssuesRaw as { state?: { name: string } }[])
    .filter((i) => !TERMINAL.test(i.state?.name ?? ""));

  const yesterday = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split("T")[0];

  const [reviewsPerPR, prCommentsPerPR, issueCommentsPerPR, commitsRaw, slackPresenceMessages] = await Promise.all([
    Promise.all(
      openPRs.map((pr) =>
        listPRReviews(config.github_org, repo, pr.number, entityId)
      )
    ),
    Promise.all(
      openPRs.map((pr) =>
        listPRComments(config.github_org, repo, pr.number, entityId)
      )
    ),
    Promise.all(
      openPRs.map((pr) =>
        listIssueComments(config.github_org, repo, pr.number, entityId)
      )
    ),
    listCommits(config.github_org, repo, { since: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString() }, entityId),
    searchSlackMessages({ query: `after:${yesterday}`, count: 50, channelIds: config.slack_channel_ids }, entityId),
  ]);

  // Run service functions
  const prCounts = aggregatePRCounts([allPRs as never[]]);
  const ticketCounts = aggregateTicketCounts(linearIssuesRaw as never[], linearStates as never[]);
  const prTrend = computeTrend(prCounts.prs_merged_this_week, prCounts.prs_merged_last_week);
  const ticketTrend = computeTrend(ticketCounts.tickets_completed_this_week, ticketCounts.tickets_completed_last_week);
  const stalePRs = detectStalePRs(openPRs as never[], reviewsPerPR as never[][], config.stale_pr_hours, engineers);
  const blockedTickets = detectBlockedTickets(linearIssuesRaw as never[], linearStates as never[], engineers);
  const teamActivity = buildTeamActivity(openPRs as never[], openIssues as never[], engineers, reviewsPerPR as never[][], prCommentsPerPR as never[][], issueCommentsPerPR as never[][], commitsRaw as never[], slackPresenceMessages as never[]);

  // Debug: show issue states and dates
  const issueDebug = (linearIssuesRaw as { title: string; state?: unknown; assignee?: unknown; updatedAt?: string; completedAt?: string }[]).map((issue) => ({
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
      total_issues: linearIssuesRaw.length,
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
