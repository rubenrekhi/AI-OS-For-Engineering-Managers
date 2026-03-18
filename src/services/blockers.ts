import type { BlockedItem, Engineer } from "@/types/database";
import { resolveEngineerByGithub, resolveEngineerByLinear, resolveEngineerBySlack } from "./engineers";
import type { BlockedRowWithMeta } from "./blockerValidation";

type BlockedRow = Omit<BlockedItem, "id" | "synced_at" | "first_detected_at">;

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

interface RawRelation {
  type: string;
  relatedIssue: { id: string; identifier: string; title: string; state?: { name: string } };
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
  relations?: { nodes: RawRelation[] };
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

// Whole-word match for "blocked" — used for Slack pre-filtering and Linear label/state checks.
// Avoids false positives like "unblocked". AI validation handles edge cases downstream.
const BLOCKED_WORD = /\bblocked\b/i;

// Stricter match for description-based detection — avoids flagging "not blocked", "was blocked", etc.
// Slack uses the looser BLOCKED_WORD since AI validation handles false positives there.
const ACTIVE_BLOCKER_PHRASE =
  /\b(blocked\s+(on|by|due\s+to|waiting)|currently\s+blocked|is\s+blocked|still\s+blocked)\b/i;

// Issues in these states are considered resolved — used to skip stale relation targets.
const TERMINAL_STATE_NAMES = /^(done|completed?|cancelled?|duplicate)$/i;

// Flags open PRs with no activity (review or push) beyond staleThresholdHours as blockers.
// reviews[i] corresponds to openPRs[i].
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

// Detects blocked Linear tickets via four signals (in priority order):
//   1. "Blocked by" relation — Linear stores this on the BLOCKING issue as type "blocks",
//      so we pre-scan all non-terminal issues and build a reverse lookup set.
//   2. State name contains "blocked" (explicit workflow state)
//   3. Label named "blocked"
//   4. Description matches ACTIVE_BLOCKER_PHRASE
//
// Each candidate is tagged with _detectionMethod so validateBlockersWithAI can trust
// explicit signals (relation/state/label) and only AI-validate free-text ones.
export function detectBlockedTickets(
  issues: RawIssue[],
  _linearStates: RawLinearState[],
  engineers: Engineer[],
): BlockedRowWithMeta[] {
  const results: BlockedRowWithMeta[] = [];

  // Pre-scan: if a non-terminal issue has a "blocks" relation → the target issue is blocked.
  const relationBlockedIds = new Set<string>();
  for (const issue of issues) {
    if (TERMINAL_STATE_NAMES.test(issue.state?.name ?? "")) continue;
    for (const r of issue.relations?.nodes ?? []) {
      if (r.type === "blocks") relationBlockedIds.add(r.relatedIssue.id);
    }
  }

  for (const issue of issues) {
    const isRelationBlocked = relationBlockedIds.has(issue.id);
    const isStateBlocked = BLOCKED_WORD.test(issue.state?.name ?? "");
    const isLabelBlocked = issue.labels?.nodes?.some((l) => BLOCKED_WORD.test(l.name)) ?? false;
    const isDescriptionBlocked = ACTIVE_BLOCKER_PHRASE.test(issue.description ?? "");

    if (!isRelationBlocked && !isStateBlocked && !isLabelBlocked && !isDescriptionBlocked) continue;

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
      _detectionMethod: isRelationBlocked ? "relation" : isStateBlocked ? "state" : isLabelBlocked ? "label" : "description",
    });
  }

  return results;
}

// Converts raw Slack search results into blocker candidates, pre-filtered to "blocked" messages.
// All Slack entries are tagged as free-text — AI validation and semantic dedup handle false positives.
export function detectBlockedFromSlack(
  slackResult: unknown,
  engineers: Engineer[],
): BlockedRowWithMeta[] {
  const matches =
    (slackResult as { data?: { messages?: { matches?: RawSlackMessage[] } } })
      ?.data?.messages?.matches ?? [];

  return matches
    .filter((msg) => BLOCKED_WORD.test(msg.text))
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
