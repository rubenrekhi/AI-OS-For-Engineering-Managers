import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";

const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY,
  provider: new VercelProvider(),
});

// Tools available to Claude in agent mode (chatbot). Claude decides which to call based on the
// user's question — no direct invocation needed. Keep this list focused: more tools = more input
// tokens per request, which counts against rate limits.
const CURATED_TOOL_SLUGS = [
  // Linear
  "LINEAR_LIST_LINEAR_ISSUES",
  "LINEAR_GET_LINEAR_ISSUE",
  "LINEAR_LIST_LINEAR_STATES",
  "LINEAR_GET_ALL_LINEAR_TEAMS",
  "LINEAR_LIST_LINEAR_USERS",
  "LINEAR_GET_CYCLES_BY_TEAM_ID",
  "LINEAR_GET_CURRENT_USER",
  "LINEAR_LIST_LINEAR_PROJECTS",
  "LINEAR_RUN_QUERY_OR_MUTATION",
  "LINEAR_LIST_LINEAR_COMMENTS",
  // GitHub
  // Note: GITHUB_LIST_REVIEW_REQUESTS_FOR_A_PULL_REQUEST does not exist in Composio.
  // Use GITHUB_GET_A_PULL_REQUEST and read requested_reviewers[] from the response instead.
  "GITHUB_LIST_PULL_REQUESTS",
  "GITHUB_GET_A_PULL_REQUEST",
  "GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST",
  "GITHUB_LIST_REPOSITORY_ACTIVITIES",
  "GITHUB_LIST_ORGANIZATION_MEMBERS",
  "GITHUB_GET_A_USER",
  "GITHUB_CHECK_IF_A_PULL_REQUEST_HAS_BEEN_MERGED",
  "GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST",
  "GITHUB_LIST_COMMITS_ON_A_PULL_REQUEST",
  // Slack
  "SLACK_SEARCH_MESSAGES",
  "SLACK_FETCH_CONVERSATION_HISTORY",
  "SLACK_FETCH_MESSAGE_THREAD_FROM_A_CONVERSATION",
  "SLACK_RETRIEVE_MESSAGE_PERMALINK_URL",
  "SLACK_RETRIEVE_DETAILED_USER_INFORMATION",
  "SLACK_LIST_ALL_CHANNELS",
  "SLACK_LIST_ALL_USERS",
  "SLACK_FIND_USERS",
  "SLACK_RETRIEVE_CONVERSATION_INFORMATION",
  "SLACK_LIST_MEMBERS_IN_CONVERSATION",
];

// Agent mode — returns Vercel AI SDK-compatible tool definitions for Claude
export async function getChatTools(entityId: string) {
  return composio.tools.get(entityId, { tools: CURATED_TOOL_SLUGS });
}

// Typed params for all tools used in direct mode (cron + summary).
// Agent mode (chatbot) is untyped — Claude constructs params from natural language.
type DirectToolParams = {
  GITHUB_LIST_PULL_REQUESTS: {
    owner: string;
    repo: string;
    state: "open" | "closed" | "all";
    per_page?: number;
    sort?: "created" | "updated" | "popularity" | "long-running";
  };
  GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST: {
    owner: string;
    repo: string;
    pull_number: number; // snake_case — verified from Composio docs
  }; // requested_reviewers available via GITHUB_GET_A_PULL_REQUEST response instead
  GITHUB_LIST_COMMITS: {
    owner: string;
    repo: string;
    since?: string; // ISO 8601 — only commits after this date
    per_page?: number;
  };
  GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST: {
    owner: string;
    repo: string;
    pull_number: number;
  };
  GITHUB_LIST_ISSUE_COMMENTS: {
    owner: string;
    repo: string;
    issue_number: number; // PRs are issues in GitHub — pass the PR number here
  };
  LINEAR_GET_ALL_LINEAR_TEAMS: Record<string, never>;
  LINEAR_LIST_LINEAR_STATES: { team_id: string }; // snake_case — verified from Composio docs
  LINEAR_RUN_QUERY_OR_MUTATION: { query: string }; // raw GraphQL — used when REST tools lack needed fields
  LINEAR_GET_LINEAR_ISSUE: { issue_id: string }; // used to fetch blocked issue comments
  // LINEAR_LIST_LINEAR_COMMENTS does not exist in Composio — use LINEAR_GET_LINEAR_ISSUE instead
  SLACK_LIST_ALL_CHANNELS: { limit?: number };
  SLACK_SEARCH_MESSAGES: { query: string; count?: number; channel_ids?: string[] };
  // ⚠️ Always pass channel_ids: config.slack_channel_ids — excludes DMs (privacy) and noise
  // ⚠️ Always date-filter query: `blocked OR risk after:${yesterday}` — only surface fresh signals
  // ⚠️ Pass count: 20 — default returns only 1 result
  // Response: data.messages.matches[]
  SLACK_FETCH_CONVERSATION_HISTORY: { channel: string; limit?: number }; // param is "channel" not "channelId"
};

// Direct mode — typed execution for cron + summary use
export async function executeTool<K extends keyof DirectToolParams>(
  toolSlug: K,
  params: DirectToolParams[K],
  entityId: string,
): Promise<unknown> {
  return composio.tools.execute(toolSlug, {
    userId: entityId,
    arguments: params as Record<string, unknown>,
    dangerouslySkipVersionCheck: true,
  });
}
