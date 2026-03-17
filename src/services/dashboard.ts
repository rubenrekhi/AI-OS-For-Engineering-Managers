import type { ActiveWorkItem, DashboardMetrics, Engineer, TeamActivity } from "@/types/database";
import { resolveEngineerByGithub, resolveEngineerByLinear, resolveEngineerBySlack } from "./engineers";
import { getWeekBounds, getLastWeekBounds } from "@/utils/dates";


export const ACTIVE_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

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

export interface RawPR {
  state: string;
  merged_at: string | null;
  updated_at: string;
  user?: { login: string };
  requested_reviewers?: { login: string }[];
}

export interface RawIssue {
  assignee?: { id: string; name?: string; email?: string };
  state?: { name: string }; // only name is returned — no id or type
  updatedAt?: string;       // completedAt is not returned — updatedAt used as proxy
}

export interface RawReview {
  submitted_at: string;
  user?: { login: string };
}

export interface RawCommit {
  commit?: { author?: { date?: string } };
  author?: { login: string };
}

export interface RawSlackMessage {
  user?: string;
  ts: string;
}

export interface RawPRComment {
  created_at: string;
  user?: { login: string };
}

// General PR conversation comments (issue comments in GitHub's API)
export interface RawIssueComment {
  created_at: string;
  user?: { login: string };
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
// _linearStates is unused — state.name on each issue is used directly for matching.
export function aggregateTicketCounts(
  issues: RawIssue[],
  _linearStates: RawLinearState[],
): {
  tickets_completed_this_week: number;
  tickets_completed_last_week: number;
} {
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
// Activity signals (in addition to open PRs/tickets): PR reviews, inline comments, issue comments, commits, Slack messages.
export function buildTeamActivity(
  openPRs: RawPR[],
  openIssues: RawIssue[],
  engineers: Engineer[],
  reviews: RawReview[][] = [],
  prComments: RawPRComment[][] = [],
  issueComments: RawIssueComment[][] = [],
  commits: RawCommit[] = [],
  slackMessages: RawSlackMessage[] = [],
): Omit<TeamActivity, "id" | "synced_at">[] {
  const map = new Map<string, Omit<TeamActivity, "id" | "synced_at">>();

  for (const eng of engineers) {
    map.set(eng.id, {
      engineer_id: eng.id,
      display_name: eng.display_name,
      open_tickets: 0,
      open_prs: 0,
      pending_reviews: 0,
      last_activity_at: null,
      last_activity_source: null,
    });
  }

  function maybeUpdate(
    engId: string,
    timestamp: string,
    source: "github" | "linear" | "slack",
  ) {
    const row = map.get(engId);
    if (!row) return;
    if (!row.last_activity_at || new Date(timestamp) > new Date(row.last_activity_at)) {
      row.last_activity_at = timestamp;
      row.last_activity_source = source;
    }
  }

  for (const pr of openPRs) {
    if (!pr.user?.login) continue;
    const eng = resolveEngineerByGithub(pr.user.login, engineers);
    if (!eng) continue;
    map.get(eng.id)!.open_prs++;
  }

  for (const pr of openPRs) {
    if (!pr.requested_reviewers) continue;
    for (const reviewer of pr.requested_reviewers) {
      if (!reviewer.login) continue;
      const eng = resolveEngineerByGithub(reviewer.login, engineers);
      if (!eng) continue;
      map.get(eng.id)!.pending_reviews++;
    }
  }

  for (const issue of openIssues) {
    if (!issue.assignee?.id) continue;
    const eng = resolveEngineerByLinear(issue.assignee.id, engineers);
    if (!eng) continue;
    map.get(eng.id)!.open_tickets++;
  }

  // PR reviews — submitted_at is when the engineer personally acted
  for (const prReviews of reviews) {
    for (const review of prReviews) {
      if (!review.user?.login || !review.submitted_at) continue;
      const eng = resolveEngineerByGithub(review.user.login, engineers);
      if (!eng) continue;
      maybeUpdate(eng.id, review.submitted_at, "github");
    }
  }

  // PR inline review comments
  for (const comments of prComments) {
    for (const comment of comments) {
      if (!comment.user?.login || !comment.created_at) continue;
      const eng = resolveEngineerByGithub(comment.user.login, engineers);
      if (!eng) continue;
      maybeUpdate(eng.id, comment.created_at, "github");
    }
  }

  // General PR conversation comments (issue comments in GitHub's API)
  for (const comments of issueComments) {
    for (const comment of comments) {
      if (!comment.user?.login || !comment.created_at) continue;
      const eng = resolveEngineerByGithub(comment.user.login, engineers);
      if (!eng) continue;
      maybeUpdate(eng.id, comment.created_at, "github");
    }
  }

  // Commits — pushed_at is the strongest "engineer is at keyboard" signal
  for (const commit of commits) {
    if (!commit.author?.login || !commit.commit?.author?.date) continue;
    const eng = resolveEngineerByGithub(commit.author.login, engineers);
    if (!eng) continue;
    maybeUpdate(eng.id, commit.commit.author.date, "github");
  }

  // Slack messages — engineer sent a message in a team channel
  for (const msg of slackMessages) {
    if (!msg.user || !msg.ts) continue;
    const eng = resolveEngineerBySlack(msg.user, engineers);
    if (!eng) continue;
    const timestamp = new Date(parseFloat(msg.ts) * 1000).toISOString();
    maybeUpdate(eng.id, timestamp, "slack");
  }

  return Array.from(map.values());
}

interface RawLinearIssueForWork {
  id: string;
  identifier: string;
  title: string;
  url?: string;
  state?: { name: string };
  assignee?: { id: string };
}

export function buildActiveWorkItems(
  openIssues: RawLinearIssueForWork[],
  engineers: Engineer[],
): Omit<ActiveWorkItem, 'id' | 'synced_at'>[] {
  const rows: Omit<ActiveWorkItem, 'id' | 'synced_at'>[] = [];

  for (const issue of openIssues) {
    if (!issue.assignee?.id) continue;
    const eng = resolveEngineerByLinear(issue.assignee.id, engineers);
    if (!eng) continue;
    rows.push({
      engineer_id: eng.id,
      source: 'linear',
      source_id: issue.id,
      identifier: issue.identifier,
      title: issue.title,
      status_slug: issue.state?.name ?? 'Unknown',
      source_url: issue.url ?? null,
    });
  }

  return rows;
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
