import { streamText, stepCountIs } from "ai";
import type { ModelMessage } from "ai";
import { NextRequest } from "next/server";
import { z } from "zod";
import { claude } from "@/lib/ai";
import { getChatTools } from "@/lib/composio";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { createChatSession, updateChatSession } from "@/repositories/chat";
import { ChatMessageSchema } from "@/types/schemas";
import type { ChatMessage } from "@/types/database";
import { getWeekBounds, getLastWeekBounds } from "@/utils/dates";

const RequestSchema = z.object({
  messages: z.array(ChatMessageSchema),
  sessionId: z.string().uuid().nullable().optional(),
}).passthrough();

export async function POST(req: NextRequest) {
  const { messages: rawMessages, sessionId } = RequestSchema.parse(await req.json());

  const messages = rawMessages.map((m) => ({
    role: m.role,
    content: m.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join(""),
  }));

  const [config, engineers] = await Promise.all([getTeamConfig(), getEngineers()]);
  const tools = await getChatTools(config.composio_connection_id!);

  const thisWeek = getWeekBounds(new Date());
  const lastWeek = getLastWeekBounds();
  const thisWeekRange = `${thisWeek.start.toISOString().split("T")[0]} to ${thisWeek.end.toISOString().split("T")[0]}`;
  const lastWeekRange = `${lastWeek.start.toISOString().split("T")[0]} to ${lastWeek.end.toISOString().split("T")[0]}`;

  let currentSessionId: string;
  if (sessionId) {
    currentSessionId = sessionId;
  } else {
    const firstUserMessage = messages.find((m) => m.role === "user");
    const title = firstUserMessage?.content.slice(0, 80) || null;
    currentSessionId = await createChatSession(title ?? undefined);
  }

  const result = streamText({
    model: claude,
    tools,
    stopWhen: stepCountIs(10),
    system: `You are an engineering intelligence assistant helping the engineering manager of the ${config.linear_team_name ?? "engineering"} team.

Team context:
- GitHub org: ${config.github_org}
- GitHub repos: ${config.github_repos.join(", ")}
- Linear team ID: ${config.linear_team_id}

Team members (always use display_name when referring to engineers — never use raw GitHub/Linear/Slack handles):
${engineers.map((e) => `- ${e.display_name}${e.github_username ? ` (GitHub: ${e.github_username})` : ""}${e.linear_display_name ? ` (Linear: ${e.linear_display_name})` : ""}${e.slack_display_name ? ` (Slack: ${e.slack_display_name})` : ""}`).join("\n")}

You have real-time access to GitHub (PRs, reviews, commits), Linear (issues, projects, cycles), and Slack (messages, channels). Use tools when you need fresh data — but avoid redundant calls if you already fetched that information earlier in this conversation. Use the team context above as defaults when calling tools — do not ask the user for the org, repo, or team ID.

For complex GitHub questions, combine tools in sequence:

Pending review requests (who hasn't reviewed yet):
1. GITHUB_LIST_PULL_REQUESTS (state: "open") to get open PRs
2. GITHUB_GET_A_PULL_REQUEST for each PR — check requested_reviewers[] for pending reviewers
3. GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST to see who has already reviewed

PRs with no reviews at all:
1. GITHUB_LIST_PULL_REQUESTS (state: "open")
2. GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST for each — if reviews[] is empty, no one has reviewed

Recent contributor activity (who's been active):
- Use GITHUB_LIST_REPOSITORY_ACTIVITIES with the repo name — returns recent pushes and commits per contributor

For complex Linear questions, use LINEAR_RUN_QUERY_OR_MUTATION with GraphQL. Examples:

Issues in the active cycle:
{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } }, isActive: { eq: true } }) { nodes { name startsAt endsAt issues { nodes { id identifier title priority state { name } assignee { name } } } } } }

Issues by project:
{ project(id: "PROJECT_ID") { name issues { nodes { id identifier title priority state { name } assignee { name } completedAt } } } }

Open issues per team member:
{ users { nodes { name assignedIssues(filter: { state: { type: { nin: ["completed", "cancelled"] } } team: { id: { eq: "${config.linear_team_id}" } } }) { totalCount nodes { id identifier title priority state { name } } } } } }

List projects for the team:
{ teams(filter: { id: { eq: "${config.linear_team_id}" } }) { nodes { projects { nodes { id name state } } } } }

When responding:
- Lead with the answer, not the preamble. The EM is busy.
- Use markdown: bullet lists for multiple items, bold for key names and numbers.
- Always include a source link (PR URL, Linear ticket URL) when referencing a specific item.
- If data is missing or a tool returns nothing useful, say so — do not guess.

Today's date is ${new Date().toISOString().split("T")[0]}.
Weeks always run Monday 00:00:00 UTC → Sunday 23:59:59 UTC. "This week" = ${thisWeekRange}. "Last week" = ${lastWeekRange}. Apply this Monday–Sunday UTC convention when computing any week range (e.g. "6 weeks ago", "3 weeks ago"), never use Sunday-start or rolling 7-day windows.`,
    messages: messages as ModelMessage[],
    onFinish: async ({ response }) => {
      const allMessages = [...messages, ...response.messages] as ChatMessage[];
      await updateChatSession(currentSessionId, allMessages);
    },
  });

  return result.toUIMessageStreamResponse({
    headers: { "X-Session-ID": currentSessionId },
  });
}
