import { executeTool } from "@/lib/composio";

// ─── GitHub interfaces ────────────────────────────────────────────────────────

export interface GithubPR {
  number: number;
  title: string;
  state: string;
  html_url: string;
  merged_at: string | null;
  updated_at: string;
  created_at?: string;
  user?: { login: string };
  requested_reviewers?: { login: string }[];
  head?: { repo?: { name?: string } };
}

export interface GithubReview {
  submitted_at: string;
  state?: string;
  user?: { login: string };
}

export interface GithubPRComment {
  created_at: string;
  user?: { login: string };
}

export interface GithubIssueComment {
  created_at: string;
  user?: { login: string };
}

export interface GithubCommit {
  commit?: { author?: { date?: string } };
  author?: { login: string };
}

// ─── Linear interfaces ────────────────────────────────────────────────────────

export interface LinearState {
  id: string;
  name: string;
  type: string;
}

export interface LinearTeam {
  id: string;
  name: string;
}

export interface LinearIssueCommentNode {
  body?: string;
  createdAt?: string;
  userId?: string;
  user?: { id: string; name?: string; displayName?: string };
}

// ─── Slack interfaces ─────────────────────────────────────────────────────────

export interface SlackMessage {
  text: string;
  user?: string;
  ts: string;
  permalink?: string;
  channel?: { id: string; name: string };
  username?: string;
}

export interface SlackChannel {
  id: string;
  name: string;
}

// ─── GitHub helpers ───────────────────────────────────────────────────────────

export async function listPullRequests(
  owner: string,
  repo: string,
  params: {
    state: "open" | "closed" | "all";
    per_page?: number;
    sort?: "created" | "updated" | "popularity" | "long-running";
  },
  entityId: string,
): Promise<GithubPR[]> {
  const r = await executeTool("GITHUB_LIST_PULL_REQUESTS", { owner, repo, ...params }, entityId);
  return (r as { data?: { pull_requests?: GithubPR[] } }).data?.pull_requests ?? [];
}

export async function listPRReviews(
  owner: string,
  repo: string,
  pullNumber: number,
  entityId: string,
): Promise<GithubReview[]> {
  const r = await executeTool(
    "GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST",
    { owner, repo, pull_number: pullNumber },
    entityId,
  );
  return (r as { data?: { reviews?: GithubReview[] } }).data?.reviews ?? [];
}

export async function listPRComments(
  owner: string,
  repo: string,
  pullNumber: number,
  entityId: string,
): Promise<GithubPRComment[]> {
  const r = await executeTool(
    "GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST",
    { owner, repo, pull_number: pullNumber },
    entityId,
  );
  return (r as { data?: { comments?: GithubPRComment[] } }).data?.comments ?? [];
}

export async function listIssueComments(
  owner: string,
  repo: string,
  issueNumber: number,
  entityId: string,
): Promise<GithubIssueComment[]> {
  const r = await executeTool(
    "GITHUB_LIST_ISSUE_COMMENTS",
    { owner, repo, issue_number: issueNumber },
    entityId,
  );
  return (r as { data?: { comments?: GithubIssueComment[] } }).data?.comments ?? [];
}

export async function listCommits(
  owner: string,
  repo: string,
  params: { since?: string; per_page?: number },
  entityId: string,
): Promise<GithubCommit[]> {
  const r = await executeTool("GITHUB_LIST_COMMITS", { owner, repo, ...params }, entityId);
  return (r as { data?: { commits?: GithubCommit[] } }).data?.commits ?? [];
}

// ─── Linear helpers ───────────────────────────────────────────────────────────

export async function listLinearStates(
  teamId: string,
  entityId: string,
): Promise<LinearState[]> {
  const r = await executeTool("LINEAR_LIST_LINEAR_STATES", { team_id: teamId }, entityId);
  return (r as { data?: { states?: LinearState[] } }).data?.states ?? [];
}

export async function getLinearTeams(entityId: string): Promise<LinearTeam[]> {
  const r = await executeTool("LINEAR_GET_ALL_LINEAR_TEAMS", {}, entityId);
  return (r as { data?: { teams?: LinearTeam[] } }).data?.teams ?? [];
}

// Returns unknown — callers own the specific GraphQL response shape
export async function runLinearQuery(query: string, entityId: string): Promise<unknown> {
  return executeTool("LINEAR_RUN_QUERY_OR_MUTATION", { query }, entityId);
}

export async function getLinearIssueComments(
  issueId: string,
  entityId: string,
): Promise<LinearIssueCommentNode[]> {
  const r = await executeTool("LINEAR_GET_LINEAR_ISSUE", { issue_id: issueId }, entityId);
  return (
    (r as { data?: { issue?: { comments?: { nodes?: LinearIssueCommentNode[] } } } })
      .data?.issue?.comments?.nodes ?? []
  );
}

// ─── Slack helpers ────────────────────────────────────────────────────────────

export async function searchSlackMessages(
  params: { query: string; count?: number; channelIds?: string[] },
  entityId: string,
): Promise<SlackMessage[]> {
  const { query, count, channelIds } = params;
  const r = await executeTool(
    "SLACK_SEARCH_MESSAGES",
    { query, count, channel_ids: channelIds },
    entityId,
  );
  return (
    (r as { data?: { messages?: { matches?: SlackMessage[] } } }).data?.messages?.matches ?? []
  );
}

export async function listSlackChannels(
  params: { limit?: number },
  entityId: string,
): Promise<SlackChannel[]> {
  const r = await executeTool("SLACK_LIST_ALL_CHANNELS", params, entityId);
  return (r as { data?: { channels?: SlackChannel[] } }).data?.channels ?? [];
}

export async function getChannelHistory(
  channel: string,
  params: { limit?: number },
  entityId: string,
): Promise<SlackMessage[]> {
  const r = await executeTool("SLACK_FETCH_CONVERSATION_HISTORY", { channel, ...params }, entityId);
  return (r as { data?: { messages?: SlackMessage[] } }).data?.messages ?? [];
}
