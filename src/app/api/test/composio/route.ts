import { NextResponse } from "next/server";
import { executeTool } from "@/lib/composio";
import { getTeamConfig } from "@/repositories/team";

const raw = (r: unknown) => (r as { data?: unknown }).data;

export async function GET() {
  const config = await getTeamConfig();
  const entityId = config.composio_connection_id!;
  const repo = config.github_repos[0];

  // 48h lookback (not 24h) — server runs UTC, so a 24h window misses messages from "yesterday" in EST
  const yesterday = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split("T")[0];

  // 1. GitHub PRs
  const prs = await executeTool("GITHUB_LIST_PULL_REQUESTS", { owner: config.github_org, repo, state: "all" }, entityId);
  const prList = ((prs as { data?: { pull_requests?: { number: number; state: string; title: string; user: { login: string }; updated_at: string }[] } }).data?.pull_requests ?? []);

  // 2. GitHub reviews on first PR
  const firstPR = prList[0];
  const reviews = firstPR
    ? await executeTool("GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST", { owner: config.github_org, repo, pull_number: firstPR.number }, entityId)
    : null;

  // 3. Linear teams
  const allTeams = await executeTool("LINEAR_GET_ALL_LINEAR_TEAMS", {}, entityId);

  // 4. Linear states
  const linearStates = await executeTool("LINEAR_LIST_LINEAR_STATES", { team_id: config.linear_team_id }, entityId);

  // 5. Linear issues (via GraphQL — LINEAR_LIST_LINEAR_ISSUES omits relations)
  const linearIssues = await executeTool("LINEAR_RUN_QUERY_OR_MUTATION", {
    query: `{ issues(filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { id identifier title url updatedAt state { name } assignee { id name email } labels { nodes { name } } description relations { nodes { type relatedIssue { id identifier title state { name } } } } } } }`,
  }, entityId);

  // 6. Linear cycles via GraphQL (LINEAR_GET_CYCLES_BY_TEAM_ID omits startsAt and issues)
  const linearCycles = await executeTool("LINEAR_RUN_QUERY_OR_MUTATION", {
    query: `{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } }, startsAt: { gt: "${new Date().toISOString()}" } }) { nodes { name startsAt endsAt issues { nodes { id estimate } } } } }`,
  }, entityId);

  // 7. Slack search — date-filtered, team channels only (no DMs)
  const slackMessages = await executeTool("SLACK_SEARCH_MESSAGES", {
    query: `blocked OR risk after:${yesterday}`,
    count: 20,
    channel_ids: config.slack_channel_ids,
  }, entityId);

  return NextResponse.json({
    GITHUB_LIST_PULL_REQUESTS: prList.map(p => ({ number: p.number, title: p.title, state: p.state, author: p.user?.login, updated_at: p.updated_at })),
    GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST: {
      pr: firstPR ? { number: firstPR.number, title: firstPR.title } : null,
      reviews: raw(reviews),
    },
    LINEAR_GET_ALL_LINEAR_TEAMS: raw(allTeams),
    LINEAR_LIST_LINEAR_STATES: raw(linearStates),
    LINEAR_ISSUES_GRAPHQL: raw(linearIssues),
    LINEAR_GET_CYCLES_BY_TEAM_ID: raw(linearCycles),
    SLACK_SEARCH_MESSAGES: {
      query_used: `blocked OR risk after:${yesterday}`,
      channels_searched: config.slack_channel_ids,
      total: (slackMessages as { data?: { messages?: { total?: number } } }).data?.messages?.total,
      matches: (slackMessages as { data?: { messages?: { matches?: unknown[] } } }).data?.messages?.matches,
    },
  });
}
