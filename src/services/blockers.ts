import type { BlockedItem, Engineer } from "@/types/database";
import { resolveEngineerByGithub, resolveEngineerByLinear } from "./engineers";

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
  state?: { name: string }; // Composio returns name only — no id or type
  assignee?: { id: string; name?: string; email?: string };
}

interface RawLinearState {
  id: string;
  name: string;
  type: string;
}

// A PR is stale if it's open and the last activity (latest review or PR updated_at)
// is older than staleThresholdHours. reviews[i] is the reviews array for openPRs[i].
export function detectStalePRs(
  openPRs: RawPR[],
  reviews: RawReview[][],
  staleThresholdHours: number,
  engineers: Engineer[],
): BlockedRow[] {
  const now = Date.now();
  const thresholdMs = staleThresholdHours * 60 * 60 * 1000;
  const blocked: BlockedRow[] = [];

  for (let i = 0; i < openPRs.length; i++) {
    const pr = openPRs[i];
    const prReviews = reviews[i] ?? [];

    const lastReviewAt = prReviews.length > 0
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
      });
    }
  }

  return blocked;
}

// A ticket is blocked if its Linear state name contains "blocked" (case-insensitive).
// linearStates param kept for API compatibility — Composio returns state.name on issues directly
export function detectBlockedTickets(
  issues: RawIssue[],
  _linearStates: RawLinearState[],
  engineers: Engineer[],
): BlockedRow[] {
  // Composio LINEAR_LIST_LINEAR_ISSUES returns state as { name } only — match by name
  return issues
    .filter((issue) => issue.state?.name?.toLowerCase().includes("blocked"))
    .map((issue) => {
      const engineer = issue.assignee?.id
        ? resolveEngineerByLinear(issue.assignee.id, engineers)
        : null;

      return {
        source: "linear" as const,
        source_id: issue.id,
        title: issue.title,
        identifier: issue.identifier,
        owner_name: engineer?.display_name ?? null,
        engineer_id: engineer?.id ?? null,
        source_url: issue.url,
        blocked_reason: "blocked_status" as const,
        last_activity_at: issue.updatedAt,
      };
    });
}
