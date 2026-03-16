import type { BlockedItem, Engineer } from "@/types/database";
import { resolveEngineerByGithub, resolveEngineerByLinear, resolveEngineerBySlack } from "./engineers";
import type { BlockedRowWithMeta } from "./blockerValidation";

type BlockedRow = Omit<BlockedItem, "id" | "synced_at">;

interface RawPR {
  number: number;
  title: string;
  html_url: string;
  updated_at: string;
  user?: { login: string };
}

interface RawReview {
  submitted_at: string;
}

interface RawIssue {
  id: string;
  title: string;
  identifier: string;
  url: string;
  updatedAt: string;
  state?: { name: string };
  assignee?: { id: string; name?: string; email?: string };
  labels?: { nodes: { name: string }[] };
  description?: string;
}

interface RawLinearState {
  id: string;
  name: string;
  type: string;
}

interface RawSlackMessage {
  text: string;
  user?: string;
  ts: string;
  permalink?: string;
  channel?: { id: string; name: string };
}

// Matches "blocked" as a whole word to avoid partial matches like "unblocked"
const BLOCKED_WORD = /\bblocked\b/i;

// Matches phrases that clearly indicate an active blocker in free text (descriptions, Slack).
// Avoids false positives like "not blocked", "unblocked", "was blocked".
const ACTIVE_BLOCKER_PHRASE =
  /\b(blocked\s+(on|by|due\s+to|waiting)|currently\s+blocked|is\s+blocked|still\s+blocked)\b/i;

// A PR is stale if it's open and the last activity (latest review or PR updated_at)
// is older than staleThresholdHours. reviews[i] is the reviews array for openPRs[i].
export function detectStalePRs(
  openPRs: RawPR[],
  reviews: RawReview[][],
  staleThresholdHours: number,
  engineers: Engineer[],
): BlockedRowWithMeta[] {
  const now = Date.now();
  const thresholdMs = staleThresholdHours * 60 * 60 * 1000;
  const blocked: BlockedRowWithMeta[] = [];

  for (let i = 0; i < openPRs.length; i++) {
    const pr = openPRs[i];
    const prReviews = reviews[i] ?? [];

    const lastReviewAt =
      prReviews.length > 0
        ? Math.max(...prReviews.map((r) => new Date(r.submitted_at).getTime()))
        : null;

    const lastActivityAt = lastReviewAt
      ? Math.max(new Date(pr.updated_at).getTime(), lastReviewAt)
      : new Date(pr.updated_at).getTime();

    if (now - lastActivityAt > thresholdMs) {
      const engineer = pr.user?.login
        ? resolveEngineerByGithub(pr.user.login, engineers)
        : null;

      blocked.push({
        source: "github",
        source_id: String(pr.number),
        title: pr.title,
        identifier: `#${pr.number}`,
        owner_name: engineer?.display_name ?? pr.user?.login ?? null,
        engineer_id: engineer?.id ?? null,
        source_url: pr.html_url,
        blocked_reason: "stale_review",
        last_activity_at: new Date(lastActivityAt).toISOString(),
        slack_context: null,
        ai_title: null,
        description: null,
        _detectionMethod: "stale_pr",
      });
    }
  }

  return blocked;
}

// Detects blocked Linear tickets via three signals (in priority order):
//   1. Workflow state name contains "blocked" — explicit status set by the team
//   2. A label named "blocked" — common alternative to a dedicated workflow state
//   3. Description matches a clear blocker phrase — catches issues noted inline
//
// Each candidate is tagged with its detection method so validateBlockersWithAI
// can trust explicit signals and only validate free-text ones.
export function detectBlockedTickets(
  issues: RawIssue[],
  _linearStates: RawLinearState[],
  engineers: Engineer[],
): BlockedRowWithMeta[] {
  const results: BlockedRowWithMeta[] = [];

  for (const issue of issues) {
    const isStateBlocked = BLOCKED_WORD.test(issue.state?.name ?? "");
    const isLabelBlocked = issue.labels?.nodes?.some((l) => BLOCKED_WORD.test(l.name)) ?? false;
    const isDescriptionBlocked = ACTIVE_BLOCKER_PHRASE.test(issue.description ?? "");

    if (!isStateBlocked && !isLabelBlocked && !isDescriptionBlocked) continue;

    const engineer = issue.assignee?.id
      ? resolveEngineerByLinear(issue.assignee.id, engineers)
      : null;

    results.push({
      source: "linear" as const,
      source_id: issue.id,
      title: issue.title,
      identifier: issue.identifier,
      owner_name: engineer?.display_name ?? null,
      engineer_id: engineer?.id ?? null,
      source_url: issue.url,
      blocked_reason: "blocked_status" as const,
      last_activity_at: issue.updatedAt,
      slack_context: null,
      ai_title: null,
      description: null,
      // Tag with the highest-confidence signal so validation can trust state/label
      _detectionMethod: isStateBlocked ? "state" : isLabelBlocked ? "label" : "description",
    });
  }

  return results;
}

// Converts raw Slack search results into blocker candidates.
// Only includes messages that contain an active-blocker phrase (reduces noise).
// All Slack entries are tagged as free-text and go through AI validation.
export function detectBlockedFromSlack(
  slackResult: unknown,
  engineers: Engineer[],
): BlockedRowWithMeta[] {
  const matches =
    (slackResult as { data?: { messages?: { matches?: RawSlackMessage[] } } })
      ?.data?.messages?.matches ?? [];

  return matches
    .filter((msg) => ACTIVE_BLOCKER_PHRASE.test(msg.text))
    .map((msg) => {
      const engineer = msg.user
        ? resolveEngineerBySlack(msg.user, engineers)
        : null;

      const title =
        msg.text.length > 120 ? msg.text.slice(0, 117) + "..." : msg.text;

      return {
        source: "slack" as const,
        source_id: msg.ts,
        title,
        identifier: msg.channel?.name ? `#${msg.channel.name}` : "slack",
        owner_name: engineer?.display_name ?? null,
        engineer_id: engineer?.id ?? null,
        source_url: msg.permalink ?? "",
        blocked_reason: "blocked_status" as const,
        last_activity_at: new Date(parseFloat(msg.ts) * 1000).toISOString(),
        slack_context: null,
        ai_title: null,
        description: null,
        _detectionMethod: "slack" as const,
      };
    });
}

// Re-export BlockedRow for callers that only need the DB-safe type
export type { BlockedRow };
