import { NextResponse } from "next/server";
import {
  listPullRequests,
  listPRReviews,
  getLinearTeams,
  listLinearStates,
  runLinearQuery,
  searchSlackMessages,
} from "@/utils/tools";
import { getTeamConfig } from "@/repositories/team";

export async function GET() {
  const config = await getTeamConfig();
  const entityId = config.composio_connection_id!;
  const repo = config.github_repos[0];

  // 48h lookback (not 24h) — server runs UTC, so a 24h window misses messages from "yesterday" in EST
  const yesterday = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split("T")[0];

  // 1. GitHub PRs
  const prList = await listPullRequests(config.github_org, repo, { state: "all" }, entityId);

  // 2. GitHub reviews on first PR
  const firstPR = prList[0];
  const reviews = firstPR
    ? await listPRReviews(config.github_org, repo, firstPR.number, entityId)
    : null;

  // 3. Linear teams
  const allTeams = await getLinearTeams(entityId);

  // 4. Linear states
  const linearStates = await listLinearStates(config.linear_team_id, entityId);

  // 5. Linear issues (via GraphQL — LINEAR_LIST_LINEAR_ISSUES omits relations)
  const linearIssues = await runLinearQuery(
    `{ issues(filter: { team: { id: { eq: "${config.linear_team_id}" } } }) { nodes { id identifier title url updatedAt state { name } assignee { id name email } labels { nodes { name } } description relations { nodes { type relatedIssue { id identifier title state { name } } } } } } }`,
    entityId,
  );

  // 6. Linear cycles via GraphQL (LINEAR_GET_CYCLES_BY_TEAM_ID omits startsAt and issues)
  const linearCycles = await runLinearQuery(
    `{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } }, startsAt: { gt: "${new Date().toISOString()}" } }) { nodes { name startsAt endsAt issues { nodes { id estimate } } } } }`,
    entityId,
  );

  // 7. Slack search — date-filtered, team channels only (no DMs)
  const slackMatches = await searchSlackMessages({
    query: `blocked OR risk after:${yesterday}`,
    count: 20,
    channelIds: config.slack_channel_ids,
  }, entityId);

  return NextResponse.json({
    GITHUB_LIST_PULL_REQUESTS: prList.map(p => ({ number: p.number, title: p.title, state: p.state, author: p.user?.login, updated_at: p.updated_at })),
    GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST: {
      pr: firstPR ? { number: firstPR.number, title: firstPR.title } : null,
      reviews,
    },
    LINEAR_GET_ALL_LINEAR_TEAMS: allTeams,
    LINEAR_LIST_LINEAR_STATES: linearStates,
    LINEAR_ISSUES_GRAPHQL: (linearIssues as { data?: unknown })?.data,
    LINEAR_GET_CYCLES_BY_TEAM_ID: (linearCycles as { data?: unknown })?.data,
    SLACK_SEARCH_MESSAGES: {
      query_used: `blocked OR risk after:${yesterday}`,
      channels_searched: config.slack_channel_ids,
      matches: slackMatches,
    },
  });
}
