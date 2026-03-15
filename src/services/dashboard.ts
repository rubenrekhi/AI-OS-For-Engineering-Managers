import type { DashboardMetrics, Engineer, TeamActivity } from "@/types/database";
import { resolveEngineerByGithub, resolveEngineerByLinear } from "./engineers";

export const ACTIVE_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

// --- Date helpers (no library needed) ---

function getWeekBounds(date: Date): { start: Date; end: Date } {
  const d = new Date(date);
  // Monday = 0 offset, Sunday = 6
  const day = d.getUTCDay(); // 0=Sun, 1=Mon ... 6=Sat
  const diffToMonday = (day === 0 ? -6 : 1 - day);
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() + diffToMonday);
  monday.setUTCHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  sunday.setUTCHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

function getLastWeekBounds(): { start: Date; end: Date } {
  const lastWeek = new Date();
  lastWeek.setUTCDate(lastWeek.getUTCDate() - 7);
  return getWeekBounds(lastWeek);
}

// --- Exports ---

interface RawCycle {
  startsAt?: string;
  endsAt?: string;
  issues?: { nodes?: { estimate?: number | null }[] };
}

// Returns ticket count and total story points for the next upcoming Linear cycle (startsAt > now).
// Expects the response from LINEAR_RUN_QUERY_OR_MUTATION with GraphQL shape:
//   data.data.cycles.nodes[]
// If no upcoming cycle exists, returns zeros.
export function computeUpcomingCycleMetrics(cyclesRaw: unknown): {
  upcoming_tickets_count: number;
  upcoming_story_points: number;
} {
  const nodes =
    (cyclesRaw as { data?: { data?: { cycles?: { nodes?: RawCycle[] } } } })
      ?.data?.data?.cycles?.nodes ?? [];

  // Already filtered to startsAt > now by the GraphQL query, but sort to get the nearest one first
  const sorted = [...nodes].sort(
    (a, b) =>
      new Date(a.startsAt ?? 0).getTime() - new Date(b.startsAt ?? 0).getTime(),
  );

  if (sorted.length === 0) return { upcoming_tickets_count: 0, upcoming_story_points: 0 };

  const issues = sorted[0].issues?.nodes ?? [];
  return {
    upcoming_tickets_count: issues.length,
    upcoming_story_points: issues.reduce((sum, i) => sum + (i.estimate ?? 0), 0),
  };
}

interface RawPR {
  state: string;
  merged_at: string | null;
  updated_at: string;
  user?: { login: string };
}

interface RawIssue {
  assignee?: { id: string; name?: string; email?: string };
  state?: { name: string }; // Composio returns name only — no id or type
  updatedAt?: string;       // completedAt not returned by Composio — updatedAt used as proxy
}

interface RawLinearState {
  id: string;
  type: string;
}

// Counts PRs merged this week vs last week across all repos.
// prsByRepo is an array of PR arrays, one per repo.
export function aggregatePRCounts(prsByRepo: RawPR[][]): {
  prs_merged_this_week: number;
  prs_merged_last_week: number;
} {
  const thisWeek = getWeekBounds(new Date());
  const lastWeek = getLastWeekBounds();

  let prs_merged_this_week = 0;
  let prs_merged_last_week = 0;

  for (const prs of prsByRepo) {
    for (const pr of prs) {
      if (!pr.merged_at) continue;
      const mergedAt = new Date(pr.merged_at).getTime();
      if (mergedAt >= thisWeek.start.getTime() && mergedAt <= thisWeek.end.getTime()) {
        prs_merged_this_week++;
      } else if (mergedAt >= lastWeek.start.getTime() && mergedAt <= lastWeek.end.getTime()) {
        prs_merged_last_week++;
      }
    }
  }

  return { prs_merged_this_week, prs_merged_last_week };
}

// Counts Linear issues moved to a "completed" state this week vs last week.
// linearStates param kept for API compatibility but unused — Composio returns state.name on issues directly
export function aggregateTicketCounts(
  issues: RawIssue[],
  _linearStates: RawLinearState[],
): {
  tickets_completed_this_week: number;
  tickets_completed_last_week: number;
} {
  // Composio LINEAR_LIST_LINEAR_ISSUES returns state as { name } only — no id or type.
  // Match by state name directly.
  const thisWeek = getWeekBounds(new Date());
  const lastWeek = getLastWeekBounds();

  let tickets_completed_this_week = 0;
  let tickets_completed_last_week = 0;

  for (const issue of issues) {
    if (!issue.state?.name || !/done|complet/i.test(issue.state.name)) continue;
    if (!issue.updatedAt) continue;
    const updatedAt = new Date(issue.updatedAt).getTime();
    if (updatedAt >= thisWeek.start.getTime() && updatedAt <= thisWeek.end.getTime()) {
      tickets_completed_this_week++;
    } else if (updatedAt >= lastWeek.start.getTime() && updatedAt <= lastWeek.end.getTime()) {
      tickets_completed_last_week++;
    }
  }

  return { tickets_completed_this_week, tickets_completed_last_week };
}

export function computeTrend(
  thisWeek: number,
  lastWeek: number,
): "up" | "down" | "flat" {
  if (thisWeek > lastWeek) return "up";
  if (thisWeek < lastWeek) return "down";
  return "flat";
}

// One row per engineer: count their open PRs + open tickets + last activity.
export function buildTeamActivity(
  openPRs: RawPR[],
  openIssues: RawIssue[],
  engineers: Engineer[],
): Omit<TeamActivity, "id" | "synced_at">[] {
  const map = new Map<string, Omit<TeamActivity, "id" | "synced_at">>();

  for (const eng of engineers) {
    map.set(eng.id, {
      engineer_id: eng.id,
      display_name: eng.display_name,
      open_tickets: 0,
      open_prs: 0,
      last_activity_at: null,
      last_activity_source: null,
    });
  }

  for (const pr of openPRs) {
    if (!pr.user?.login) continue;
    const eng = resolveEngineerByGithub(pr.user.login, engineers);
    if (!eng) continue;
    const row = map.get(eng.id)!;
    row.open_prs++;
    const prTime = new Date(pr.updated_at).getTime();
    if (!row.last_activity_at || prTime > new Date(row.last_activity_at).getTime()) {
      row.last_activity_at = pr.updated_at;
      row.last_activity_source = "github";
    }
  }

  for (const issue of openIssues) {
    if (!issue.assignee?.id) continue;
    const eng = resolveEngineerByLinear(issue.assignee.id, engineers);
    if (!eng) continue;
    const row = map.get(eng.id)!;
    row.open_tickets++;
    if (issue.updatedAt) {
      const issueTime = new Date(issue.updatedAt).getTime();
      if (!row.last_activity_at || issueTime > new Date(row.last_activity_at).getTime()) {
        row.last_activity_at = issue.updatedAt;
        row.last_activity_source = "linear";
      }
    }
  }

  return Array.from(map.values());
}

export function enrichMetrics(data: DashboardMetrics): DashboardMetrics & {
  prs_percentage_change: number | null;
  tickets_percentage_change: number | null;
} {
  const prs_percentage_change =
    data.prs_merged_last_week === 0
      ? null
      : Math.round(
          ((data.prs_merged_this_week - data.prs_merged_last_week) /
            data.prs_merged_last_week) *
            100,
        );

  const tickets_percentage_change =
    data.tickets_completed_last_week === 0
      ? null
      : Math.round(
          ((data.tickets_completed_this_week - data.tickets_completed_last_week) /
            data.tickets_completed_last_week) *
            100,
        );

  return { ...data, prs_percentage_change, tickets_percentage_change };
}

export function enrichTeamActivity(
  rows: TeamActivity[],
): (TeamActivity & { status: "active" | "idle" })[] {
  const now = Date.now();
  return rows.map((row) => ({
    ...row,
    status:
      row.last_activity_at &&
      now - new Date(row.last_activity_at).getTime() <= ACTIVE_THRESHOLD_MS
        ? "active"
        : "idle",
  }));
}
