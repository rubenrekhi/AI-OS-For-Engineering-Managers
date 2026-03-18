import type { BlockedItem, Engineer, TeamActivity, TeamConfig } from "@/types/database";
import {
  resolveEngineerByGithub,
  resolveEngineerByLinear,
  resolveEngineerBySlack,
} from "./engineers";
import { getWeekBounds, countWeekdays } from "@/utils/dates";

// ─── Private helpers ─────────────────────────────────────────────────────────

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function fmtDate(d: Date): string {
  return `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function msToDays(ms: number): number {
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function msToHumanDuration(ms: number): string {
  const hours = ms / (1000 * 60 * 60);
  if (hours < 1) return "< 1h";
  if (hours < 24) return `${Math.round(hours)}h`;
  return `${msToDays(ms)} days`;
}

// ─── Exports ──────────────────────────────────────────────────────────────────

export function buildSummarySystemPrompt(config: TeamConfig): string {
  return `You are an engineering intelligence assistant generating a weekly report for the ${config.linear_team_name ?? "engineering"} team at ${config.github_org}. Your audience is an engineering manager who needs to quickly understand what happened this week, what needs attention, and what to prioritise next week.

## Output guidelines

- Be factual and grounded in the data provided. Do not invent data. If information is missing, note the gap rather than guessing.
- Keep titles and descriptions concise — the EM will scan this, not read every word.
- Always include sourceUrls so the EM can click through to the original item.

## Section-specific instructions

**whatShipped**: Include ALL merged PRs and ALL completed tickets from this week — do not omit any. Use the ticket identifier or PR number in the title (e.g., "SEV-42: Add user onboarding flow").

**whatsBlocked**: Include Linear issues in a blocked state. For stale PRs, use the review status to decide: if reviewers were requested and haven't responded, treat it as blocked (the author is waiting). If no reviewers were requested or the author needs to address feedback, do not include it here — that belongs in keyRisks instead. For each item, explain *why* it is blocked based on the available comments and review status.

**keyRisks**: Identify risks by looking across all the data. Do not duplicate items already listed in whatsBlocked.
- Sprint pace falling behind projected completion
- Engineers with high open ticket/PR counts and no recent activity
- PRs where the author needs to address reviewer feedback or hasn't requested reviews
- Patterns in Slack signals (multiple people mentioning delays or blockers)
- Severity guide: "high" = will likely miss a deadline or block others if not addressed this week, "medium" = could become a problem if ignored, "low" = worth monitoring

**nextPriorities**: Derive these directly from the blockers and risks above. If something is blocked, unblocking it should be a priority. If a risk is high severity, mitigating it should be a priority. Do not generate generic priorities like "continue sprint work".`;
}

export function getReportingPeriod(): { start: Date; end: Date; label: string } {
  const { start: monday, end: sunday } = getWeekBounds(new Date());

  const label =
    monday.getUTCMonth() === sunday.getUTCMonth()
      ? `${MONTH_NAMES[monday.getUTCMonth()]} ${monday.getUTCDate()}–${sunday.getUTCDate()}, ${sunday.getUTCFullYear()}`
      : `${MONTH_NAMES[monday.getUTCMonth()]} ${monday.getUTCDate()} – ${MONTH_NAMES[sunday.getUTCMonth()]} ${sunday.getUTCDate()}, ${sunday.getUTCFullYear()}`;

  return { start: monday, end: sunday, label };
}

export function formatGatheredData(data: {
  prsByRepo: any[][];
  linearStates: any[];
  linearIssues: any[];
  linearCycles: any;
  slackMessages: any;
  openPRs: any[];
  reviews: any[][];
  reviewRequests: any[][];
  blockedIssues: any[];
  blockedComments: any[][];
  blockedItemsFromDB: BlockedItem[];
  teamActivity: TeamActivity[];
  engineers: Engineer[];
  config: TeamConfig;
  period: { start: Date; end: Date; label: string };
}): string {
  const {
    prsByRepo, linearStates, linearIssues, linearCycles,
    slackMessages, openPRs, reviews, reviewRequests,
    blockedIssues, blockedComments, blockedItemsFromDB, teamActivity, engineers, config, period,
  } = data;

  const now = new Date();
  const allPRs = prsByRepo.flat();
  const lastWeek = getWeekBounds(new Date(period.start.getTime() - 7 * 24 * 60 * 60 * 1000));

  // ─── State helpers ───────────────────────────────────────────────────────
  const isCompletedState = (stateName: string) => /done|complet/i.test(stateName);
  const isCanceledState = (stateName: string) => /cancel/i.test(stateName);
  const isTerminalState = (stateName: string) =>
    isCompletedState(stateName) || isCanceledState(stateName);
  const isBlockedState = (stateName: string) => /\bblocked\b/i.test(stateName);
  const isInProgressState = (stateName: string) =>
    /in.?progress|started|in.?review|doing/i.test(stateName);

  // ─── Active cycle ────────────────────────────────────────────────────────
  // Composio LINEAR_GET_CYCLES_BY_TEAM_ID may return in multiple shapes
  const cycles: any[] =
    linearCycles?.data?.data?.cycles?.nodes ??
    linearCycles?.data?.items ??
    linearCycles?.items ??
    [];
  const activeCycle = cycles.find((c: any) => {
    if (!c.startsAt || !c.endsAt) return false;
    return now >= new Date(c.startsAt) && now <= new Date(c.endsAt);
  });

  let daysRemaining = 0;
  let daysElapsed = 0;
  let sprintSuffix = "";
  if (activeCycle) {
    const sprintStart = new Date(activeCycle.startsAt);
    const sprintEnd = new Date(activeCycle.endsAt);
    daysRemaining = countWeekdays(now, sprintEnd);
    daysElapsed = Math.max(1, countWeekdays(sprintStart, now));
    const name = activeCycle.name ?? `Sprint ${activeCycle.number}`;
    sprintSuffix = ` (${name} — ${daysRemaining} day${daysRemaining !== 1 ? "s" : ""} remaining)`;
  }

  const lines: string[] = [];

  // ─── Section 1: Reporting Period ─────────────────────────────────────────
  lines.push("## Reporting Period");
  lines.push(`${period.label}${sprintSuffix}`);
  lines.push("");

  // ─── Section 2: What Shipped This Week ───────────────────────────────────
  lines.push("## What Shipped This Week");

  const mergedThisWeek = allPRs.filter((pr) => {
    if (!pr.merged_at) return false;
    const t = new Date(pr.merged_at).getTime();
    return t >= period.start.getTime() && t <= period.end.getTime();
  });
  const mergedLastWeek = allPRs.filter((pr) => {
    if (!pr.merged_at) return false;
    const t = new Date(pr.merged_at).getTime();
    return t >= lastWeek.start.getTime() && t <= lastWeek.end.getTime();
  });

  if (mergedThisWeek.length > 0) {
    lines.push("PRs merged:");
    for (const pr of mergedThisWeek) {
      const eng = resolveEngineerByGithub(pr.user?.login ?? "", engineers);
      const owner = eng?.display_name ?? pr.user?.login ?? "Unknown";
      const date = pr.merged_at ? fmtDate(new Date(pr.merged_at)) : "?";
      const url = pr.html_url ?? `${config.github_org}/${pr.head?.repo?.name}/pull/${pr.number}`;
      lines.push(`- "${pr.title}" by ${owner} — merged ${date} (${url})`);
    }
  } else {
    lines.push("PRs merged: none this week");
  }

  const completedThisWeek = linearIssues.filter((issue) => {
    if (!isCompletedState(issue.state?.name ?? "")) return false;
    if (!issue.completedAt) return false;
    const t = new Date(issue.completedAt).getTime();
    return t >= period.start.getTime() && t <= period.end.getTime();
  });
  const completedLastWeek = linearIssues.filter((issue) => {
    if (!isCompletedState(issue.state?.name ?? "")) return false;
    if (!issue.completedAt) return false;
    const t = new Date(issue.completedAt).getTime();
    return t >= lastWeek.start.getTime() && t <= lastWeek.end.getTime();
  });

  if (completedThisWeek.length > 0) {
    lines.push("Tickets completed:");
    for (const issue of completedThisWeek) {
      const eng = resolveEngineerByLinear(issue.assignee?.id ?? "", engineers);
      const owner = eng?.display_name ?? issue.assignee?.name ?? "Unassigned";
      const date = issue.completedAt ? fmtDate(new Date(issue.completedAt)) : "?";
      lines.push(`- ${issue.identifier ?? ""} "${issue.title}" by ${owner} — completed ${date} (${issue.url ?? ""})`);
    }
  } else {
    lines.push("Tickets completed: none this week");
  }

  const prTrend = mergedThisWeek.length > mergedLastWeek.length ? "↑" : mergedThisWeek.length < mergedLastWeek.length ? "↓" : "→";
  const ticketTrend = completedThisWeek.length > completedLastWeek.length ? "↑" : completedThisWeek.length < completedLastWeek.length ? "↓" : "→";
  lines.push(
    `Total: ${mergedThisWeek.length} PR${mergedThisWeek.length !== 1 ? "s" : ""} merged ` +
    `(${prTrend} from ${mergedLastWeek.length} last week), ` +
    `${completedThisWeek.length} ticket${completedThisWeek.length !== 1 ? "s" : ""} completed ` +
    `(${ticketTrend} from ${completedLastWeek.length} last week)`,
  );
  lines.push("");

  // ─── Section 3: Sprint Progress ──────────────────────────────────────────
  if (activeCycle) {
    lines.push("## Sprint Progress");
    const sprintIssues = linearIssues.filter(
      (i) => i.cycle?.id === activeCycle.id || i.cycleId === activeCycle.id,
    );

    const cycleName = activeCycle.name ?? `Sprint ${activeCycle.number}`;
    const cycleStart = new Date(activeCycle.startsAt);
    const cycleEnd = new Date(activeCycle.endsAt);

    if (sprintIssues.length > 0) {
      const sprintCompleted = sprintIssues.filter((i) => isCompletedState(i.state?.name ?? ""));
      const sprintCanceled = sprintIssues.filter((i) => isCanceledState(i.state?.name ?? ""));
      const sprintBlocked = sprintIssues.filter((i) => isBlockedState(i.state?.name ?? ""));
      const sprintInProgress = sprintIssues.filter(
        (i) =>
          !isTerminalState(i.state?.name ?? "") &&
          !isBlockedState(i.state?.name ?? "") &&
          isInProgressState(i.state?.name ?? ""),
      );
      const sprintNotStarted = sprintIssues.filter(
        (i) =>
          !isTerminalState(i.state?.name ?? "") &&
          !isBlockedState(i.state?.name ?? "") &&
          !isInProgressState(i.state?.name ?? ""),
      );

      const completedPct = Math.round((sprintCompleted.length / sprintIssues.length) * 100);
      lines.push(`${cycleName} (${fmtDate(cycleStart)}–${fmtDate(cycleEnd)}): ${sprintIssues.length} issues total`);
      lines.push(`- ${sprintCompleted.length} completed (${completedPct}%)`);
      lines.push(`- ${sprintInProgress.length} in progress`);
      if (sprintBlocked.length > 0) lines.push(`- ${sprintBlocked.length} blocked`);
      lines.push(`- ${sprintNotStarted.length} not started`);

      if (daysElapsed > 0 && daysRemaining > 0) {
        const pacePerDay = sprintCompleted.length / daysElapsed;
        const openCount = sprintIssues.length - sprintCompleted.length - sprintCanceled.length;
        const projectedAdditional = Math.round(pacePerDay * daysRemaining);
        const carryOver = Math.max(0, openCount - projectedAdditional);
        lines.push(
          `At current pace (${pacePerDay.toFixed(1)}/day), ~${carryOver} issue${carryOver !== 1 ? "s" : ""} will carry over to next sprint.`,
        );
      }
    } else {
      lines.push(`${cycleName} (${fmtDate(cycleStart)}–${fmtDate(cycleEnd)}): sprint issue data not available in this dataset`);
    }
    lines.push("");
  }

  // ─── Section 4: Blocked Items ─────────────────────────────────────────────
  lines.push("## Blocked Items");
  if (blockedItemsFromDB.length === 0) {
    lines.push("No blocked items detected.");
  } else {
    // Build a lookup from Linear issue id → index in blockedIssues for comment access
    const blockedIssueIndex = new Map<string, number>();
    for (let i = 0; i < blockedIssues.length; i++) {
      blockedIssueIndex.set(blockedIssues[i].id, i);
    }

    for (const item of blockedItemsFromDB) {
      const title = item.ai_title ?? item.title;
      const owner = item.owner_name ?? "Unassigned";
      const source = item.source === "github" ? "GitHub PR" : item.source === "linear" ? "Linear" : "Slack";
      const reason = item.blocked_reason === "stale_review" ? "stale — no review activity"
        : item.blocked_reason === "low_activity" ? "low activity"
        : item.blocked_reason === "blocked_status" ? "marked blocked"
        : "detected as blocked";

      lines.push(`${item.identifier ?? ""} "${title}" — ${source}, ${reason}, assigned to ${owner} (${item.source_url})`);

      // If this is a Linear issue with "blocked" state, include latest comment
      if (item.source === "linear") {
        const idx = blockedIssueIndex.get(item.source_id);
        if (idx !== undefined) {
          const comments: any[] = blockedComments[idx] ?? [];
          if (comments.length > 0) {
            const latest = comments.reduce((best: any, c: any) => {
              if (!best) return c;
              return new Date(c.createdAt ?? 0) > new Date(best.createdAt ?? 0) ? c : best;
            }, null);
            if (latest) {
              const commenter =
                resolveEngineerByLinear(latest.user?.id ?? latest.userId ?? "", engineers)
                  ?.display_name ??
                latest.user?.name ??
                latest.user?.displayName ??
                "Unknown";
              const commentDate = latest.createdAt ? fmtDate(new Date(latest.createdAt)) : "?";
              const body = (latest.body ?? "").replace(/\n/g, " ").slice(0, 200);
              lines.push(`  Last comment (${commentDate}, ${commenter}): "${body}"`);
            }
          }
        }
      }

      if (item.description) {
        lines.push(`  Context: ${item.description.replace(/\n/g, " ").slice(0, 200)}`);
      }

      const blockedForDays = msToDays(now.getTime() - new Date(item.first_detected_at).getTime());
      if (blockedForDays > 0) {
        lines.push(`  Blocked for: ${blockedForDays} day${blockedForDays !== 1 ? "s" : ""}`);
      }
    }
  }
  lines.push("");

  // ─── Section 5: Open PRs Awaiting Review ─────────────────────────────────
  lines.push("## Open PRs Awaiting Review");
  if (openPRs.length === 0) {
    lines.push("No open PRs.");
  } else {
    for (let i = 0; i < openPRs.length; i++) {
      const pr = openPRs[i];
      const author = resolveEngineerByGithub(pr.user?.login ?? "", engineers);
      const authorName = author?.display_name ?? pr.user?.login ?? "Unknown";
      const openDays = pr.created_at
        ? msToDays(now.getTime() - new Date(pr.created_at).getTime())
        : 0;
      lines.push(`PR #${pr.number} "${pr.title}" by ${authorName} — open ${openDays} day${openDays !== 1 ? "s" : ""}`);

      const prReviews: any[] = reviews[i] ?? [];
      if (prReviews.length > 0) {
        // Deduplicate by reviewer login — keep the latest submission per person
        const reviewerMap = new Map<string, any>();
        for (const r of prReviews) {
          const login = r.user?.login ?? r.login ?? "?";
          const existing = reviewerMap.get(login);
          if (!existing || new Date(r.submitted_at) > new Date(existing.submitted_at)) {
            reviewerMap.set(login, r);
          }
        }
        const reviewSummary = Array.from(reviewerMap.entries())
          .map(([login, r]) => {
            const reviewerName = resolveEngineerByGithub(login, engineers)?.display_name ?? login;
            const state =
              r.state === "APPROVED" ? "approved" :
              r.state === "CHANGES_REQUESTED" ? "changes requested" : "commented";
            return `${reviewerName} (${state})`;
          })
          .join(", ");
        lines.push(`  Reviews: ${reviewSummary}`);
        const hasChangesRequested = Array.from(reviewerMap.values()).some(
          (r) => r.state === "CHANGES_REQUESTED",
        );
        if (hasChangesRequested) lines.push("  Pending: author needs to address feedback");
      } else {
        lines.push("  No reviews submitted");
      }

      // reviewRequests[i] may be an array of user objects or { users: [...] }
      const rawRequests: any = reviewRequests[i] ?? [];
      const requestedReviewers: any[] = Array.isArray(rawRequests)
        ? rawRequests
        : rawRequests?.users ?? [];
      if (requestedReviewers.length > 0) {
        const names = requestedReviewers
          .map((r: any) => {
            const login = r.login ?? r.username ?? "?";
            return resolveEngineerByGithub(login, engineers)?.display_name ?? login;
          })
          .join(", ");
        lines.push(`  Requested reviewers: ${names} (no response, ${openDays} day${openDays !== 1 ? "s" : ""})`);
      }
    }
  }
  lines.push("");

  // ─── Section 6: Per-Engineer Workload ────────────────────────────────────
  lines.push("## Per-Engineer Workload");

  interface WorkloadEntry {
    engineer: Engineer;
    openPRCount: number;
    openTicketCount: number;
    pendingReviewPRs: Array<{ number: number; openDays: number }>;
  }

  const activityByEngineer = new Map(
    teamActivity.map((row) => [row.engineer_id, row]),
  );

  const workload = new Map<string, WorkloadEntry>();
  for (const eng of engineers.filter((e) => e.is_active)) {
    workload.set(eng.id, {
      engineer: eng,
      openPRCount: 0,
      openTicketCount: 0,
      pendingReviewPRs: [],
    });
  }

  for (const pr of openPRs) {
    const eng = resolveEngineerByGithub(pr.user?.login ?? "", engineers);
    if (!eng) continue;
    const w = workload.get(eng.id);
    if (!w) continue;
    w.openPRCount++;
  }

  const openLinearIssues = linearIssues.filter(
    (i) => !isTerminalState(i.state?.name ?? ""),
  );
  for (const issue of openLinearIssues) {
    const eng = resolveEngineerByLinear(issue.assignee?.id ?? "", engineers);
    if (!eng) continue;
    const w = workload.get(eng.id);
    if (!w) continue;
    w.openTicketCount++;
  }

  // Pending review requests per reviewer
  for (let i = 0; i < openPRs.length; i++) {
    const pr = openPRs[i];
    const rawRequests: any = reviewRequests[i] ?? [];
    const requestedReviewers: any[] = Array.isArray(rawRequests)
      ? rawRequests
      : rawRequests?.users ?? [];
    const openDays = pr.created_at
      ? msToDays(now.getTime() - new Date(pr.created_at).getTime())
      : 0;
    for (const r of requestedReviewers) {
      const login = r.login ?? r.username ?? "";
      const eng = resolveEngineerByGithub(login, engineers);
      if (!eng) continue;
      const w = workload.get(eng.id);
      if (w) w.pendingReviewPRs.push({ number: pr.number, openDays });
    }
  }

  if (workload.size === 0) {
    lines.push("No engineer data available.");
  } else {
    for (const [engId, w] of workload) {
      const activity = activityByEngineer.get(engId);
      const lastActiveStr = activity?.last_activity_at
        ? `last active ${msToHumanDuration(now.getTime() - new Date(activity.last_activity_at).getTime())} ago`
        : "no recent activity";
      lines.push(
        `${w.engineer.display_name}: ${w.openPRCount} open PR${w.openPRCount !== 1 ? "s" : ""}, ` +
        `${w.openTicketCount} open ticket${w.openTicketCount !== 1 ? "s" : ""}, ${lastActiveStr}`,
      );
      if (w.pendingReviewPRs.length > 0) {
        const prRefs = w.pendingReviewPRs
          .map((p) => `PR #${p.number} — ${p.openDays} day${p.openDays !== 1 ? "s" : ""}`)
          .join(", ");
        lines.push(
          `  ⚠️ Has ${w.pendingReviewPRs.length} pending review request${w.pendingReviewPRs.length !== 1 ? "s" : ""} not yet addressed (${prRefs})`,
        );
      }
    }
  }
  lines.push("");

  // ─── Section 7: Slack Signals ────────────────────────────────────────────
  lines.push("## Slack Signals (risk-related messages this week)");
  const slackMatches: any[] =
    slackMessages?.data?.messages?.matches ??
    slackMessages?.messages?.matches ??
    slackMessages?.matches ??
    [];

  if (slackMatches.length === 0) {
    lines.push("No relevant Slack messages found.");
  } else {
    for (const msg of slackMatches) {
      const channelName = msg.channel?.name ?? msg.channel ?? "unknown-channel";
      const ts = msg.ts ? fmtDate(new Date(parseFloat(msg.ts) * 1000)) : "?";
      const text = (msg.text ?? "").replace(/\n/g, " ").slice(0, 200);
      const user =
        resolveEngineerBySlack(msg.user ?? "", engineers)?.display_name ??
        msg.username ??
        msg.user ??
        "Unknown";
      lines.push(`- #${channelName} ${ts}: "${text}" (${user})`);
    }
  }

  return lines.join("\n");
}
