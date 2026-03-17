"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ExternalLink, AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import type { ActiveWorkItem, EngineerDailyActivity, TeamActivity } from "@/types/database";
import type { BlockedItemWithStaleness } from "@/repositories/blockers";

const i = t();

type EnrichedMember = TeamActivity & { status: "active" | "idle" };

interface TeamMemberCardModalProps {
  member: EnrichedMember | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blockers: BlockedItemWithStaleness[];
  teamName: string;
  activeWork: ActiveWorkItem[];
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "—";
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

// --- Capacity constants ---

const CODE_CAPACITY_PER_WEEK = 4;
const REVIEW_CAPACITY_PER_WEEK = 14;

/** Returns days remaining in the work week (Mon–Fri), including today. Weekend = 0. */
function getDaysRemainingInWeek(): number {
  const day = new Date().getDay(); // 0=Sun, 1=Mon ... 5=Fri, 6=Sat
  if (day === 0 || day === 6) return 0;
  return 6 - day; // Mon=5, Tue=4, Wed=3, Thu=2, Fri=1
}

function getCompletable(capacity: number): number {
  const remaining = getDaysRemainingInWeek();
  return Math.round(capacity * (remaining / 5));
}

// --- Mock data generation based on real member data ---

interface MemberDetail {
  team: string;
  codeCapacity: {
    assigned: number;
    capacity: number;
    completable: number;
    status: "Over capacity" | "On track" | "At risk";
  };
  reviewCapacity: {
    pendingReviews: number;
    reviewableByFriday: number;
    assignedReviews: number;
    reviewCapacity: number;
    status: "Over capacity" | "On track" | "At risk";
  };
  activeWork: ActiveWorkItem[];
}

function getMockDetail(member: EnrichedMember, teamName: string): MemberDetail {
  const seed = member.engineer_id.charCodeAt(0) + member.engineer_id.charCodeAt(1);

  const assigned = member.open_tickets;
  const codeCompletable = getCompletable(CODE_CAPACITY_PER_WEEK);

  // Review capacity: 14 reviews/week, scaled by days remaining
  const pendingReviews = member.pending_reviews;
  const reviewCompletable = getCompletable(REVIEW_CAPACITY_PER_WEEK);

  const workItems: ActiveWorkItem[] = [];
  const linearStatuses = ["In review", "In progress", "Todo", "Done"];
  const githubStatuses = ["Open", "Draft", "Stale 2.5d", "Merged"];
  const linearTitles = [
    "Rate limiting middleware for API routes",
    "Refactor session token storage layer",
    "Add pagination to dashboard endpoints",
    "Migrate auth to PKCE flow",
    "Implement webhook retry logic",
  ];
  const githubTitles = [
    "feat: add rate limiting to webhook endpoint",
    "fix: resolve token refresh race condition",
    "chore: upgrade dependencies to latest",
    "feat: add team member profile modal",
    "fix: correct timezone offset in reports",
  ];

  for (let idx = 0; idx < Math.min(assigned, 3); idx++) {
    const isGithub = idx % 2 === 1;
    const statusIdx = (seed + idx) % 4;
    if (isGithub) {
      workItems.push({
        source: "github",
        identifier: `PR-${200 + ((seed + idx) % 100)}`,
        title: githubTitles[(seed + idx) % githubTitles.length],
        status: githubStatuses[statusIdx],
        statusColor: statusIdx === 2 ? "warning" : "default",
      });
    } else {
      workItems.push({
        source: "linear",
        identifier: `LIN-${400 + ((seed + idx) % 100)}`,
        title: linearTitles[(seed + idx) % linearTitles.length],
        status: linearStatuses[statusIdx],
        statusColor: "default",
      });
    }
  }

  return {
    team: teamName,
    codeCapacity: {
      assigned,
      capacity: CODE_CAPACITY_PER_WEEK,
      completable: codeCompletable,
      status: assigned > codeCompletable ? "Over capacity" : "On track",
    },
    reviewCapacity: {
      pendingReviews,
      reviewableByFriday: reviewCompletable,
      assignedReviews: pendingReviews,
      reviewCapacity: REVIEW_CAPACITY_PER_WEEK,
      status: pendingReviews > reviewCompletable ? "Over capacity" : "On track",
    },
    activeWork: workItems,
  };
}

// --- Sub-components ---

function CapacityBar({
  label,
  description,
  status,
  filled,
  capacity,
  assigned,
  barColor,
  overflowColor,
}: {
  label: string;
  description: string;
  status: string;
  filled: number;
  capacity: number;
  assigned: number;
  barColor: string;
  overflowColor: string;
}) {
  const maxVal = Math.max(assigned, capacity, 1);
  const filledPct = Math.min((filled / maxVal) * 100, 100);
  const overflowPct =
    assigned > capacity ? ((assigned - capacity) / maxVal) * 100 : 0;
  const capacityPct = (capacity / maxVal) * 100;

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <Badge
          variant={status === "On track" ? "secondary" : "destructive"}
          className="text-[10px] shrink-0"
        >
          {status}
        </Badge>
      </div>
      <div className="relative h-2 rounded-full bg-muted mt-2 mb-1">
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${barColor}`}
          style={{ width: `${filledPct}%` }}
        />
        {overflowPct > 0 && (
          <div
            className={`absolute inset-y-0 rounded-full ${overflowColor}`}
            style={{ left: `${filledPct}%`, width: `${overflowPct}%` }}
          />
        )}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>0</span>
        <span>capacity: {capacity}</span>
        <span>assigned: {assigned}</span>
      </div>
    </div>
  );
}

function WeekChart({ data }: { data: number[] }) {
  const maxVal = Math.max(...data, 1);
  const days = [
    i.memberCard.mon,
    i.memberCard.tue,
    i.memberCard.wed,
    i.memberCard.thu,
    i.memberCard.fri,
  ];

  return (
    <div className="flex items-end justify-between gap-2 h-16">
      {data.map((val, idx) => (
        <div key={days[idx]} className="flex flex-col items-center gap-1 flex-1">
          <div className="w-full flex items-end justify-center h-10">
            <div
              className="w-full max-w-8 rounded-sm bg-primary/30"
              style={{ height: `${(val / maxVal) * 100}%`, minHeight: val > 0 ? 4 : 0 }}
            />
          </div>
          <span className="text-[10px] text-muted-foreground">{days[idx]}</span>
        </div>
      ))}
    </div>
  );
}

function formatStaleHours(hours: number | null): string {
  if (hours === null) return "";
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function getSeverityStyle(staleHours: number | null): { border: string; icon: string } {
  if (staleHours !== null && staleHours >= 72) {
    return { border: "border-red-500/50 bg-red-500/5", icon: "text-red-500" };
  }
  if (staleHours !== null && staleHours >= 24) {
    return { border: "border-yellow-500/50 bg-yellow-500/5", icon: "text-yellow-500" };
  }
  return { border: "border-yellow-500/50 bg-yellow-500/5", icon: "text-yellow-500" };
}

// --- Main modal ---

export function TeamMemberCardModal({
  member,
  open,
  onOpenChange,
  blockers,
  teamName,
  activeWork,
}: TeamMemberCardModalProps) {
  const [weekScores, setWeekScores] = useState<number[]>([0, 0, 0, 0, 0]);

  useEffect(() => {
    if (!open || !member) return;
    setWeekScores([0, 0, 0, 0, 0]);
    fetch("/api/dashboard/engineer-activity")
      .then((r) => r.json())
      .then((rows: EngineerDailyActivity[]) => {
        const scores: number[] = [0, 0, 0, 0, 0];
        for (const row of rows) {
          if (row.engineer_id !== member.engineer_id) continue;
          const day = new Date(row.date + "T00:00:00Z").getUTCDay(); // 1=Mon…5=Fri
          if (day >= 1 && day <= 5) scores[day - 1] = row.score;
        }
        setWeekScores(scores);
      })
      .catch(() => {}); // silently keep zeros on error
  }, [open, member?.engineer_id]);

  if (!member) return null;

  const detail = getMockDetail(member, teamName);
  const engineerWork = activeWork.filter((w) => w.engineer_id === member.engineer_id);
  const memberBlockers = blockers.filter((b) => b.engineer_id === member.engineer_id);
  const firstName = member.display_name.split(" ")[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-y-auto">
        {/* Header */}
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Avatar className="size-12">
              <AvatarFallback className="text-base bg-primary text-primary-foreground">
                {getInitials(member.display_name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <DialogTitle className="text-lg font-semibold">
                {member.display_name}
              </DialogTitle>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-muted-foreground">
                  {detail.team}
                </span>
                <Badge
                  variant="secondary"
                  className={`text-[10px] h-4 px-1.5 ${
                    member.status === "active"
                      ? "bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/20"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {member.status === "active"
                    ? i.dashboard.active
                    : i.dashboard.idle}
                </Badge>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2 mt-4">
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-[10px] text-muted-foreground">
              {i.dashboard.openTickets}
            </p>
            <p className="text-xl font-bold">{member.open_tickets}</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-[10px] text-muted-foreground">
              {i.dashboard.openPRs}
            </p>
            <p className="text-xl font-bold">{member.open_prs}</p>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-[10px] text-muted-foreground">
              {i.memberCard.lastActive}
            </p>
            <p className="text-xl font-bold">
              {formatRelativeTime(member.last_activity_at)}
            </p>
          </div>
        </div>

        {/* Capacity sections */}
        <div className="mt-5 space-y-5">
          <CapacityBar
            label={i.memberCard.codeCapacity}
            description={`${detail.codeCapacity.assigned} assigned — ${detail.codeCapacity.completable} realistically completable by Friday`}
            status={detail.codeCapacity.status}
            filled={detail.codeCapacity.completable}
            capacity={detail.codeCapacity.capacity}
            assigned={detail.codeCapacity.assigned}
            barColor="bg-primary"
            overflowColor="bg-red-500/60"
          />
          <CapacityBar
            label={i.memberCard.reviewCapacity}
            description={`${detail.reviewCapacity.pendingReviews} pending reviews — ${detail.reviewCapacity.reviewableByFriday} reviewable by Friday`}
            status={detail.reviewCapacity.status}
            filled={detail.reviewCapacity.assignedReviews}
            capacity={detail.reviewCapacity.reviewCapacity}
            assigned={detail.reviewCapacity.assignedReviews}
            barColor="bg-emerald-500"
            overflowColor="bg-red-500/60"
          />
        </div>

        {/* Active work */}
        <div className="mt-5">
          <h3 className="text-sm font-semibold mb-2">
            {i.memberCard.activeWork}
          </h3>
          <div className="space-y-1.5 max-h-[176px] overflow-y-auto">
            {engineerWork.length === 0 ? (
              <p className="text-xs text-muted-foreground">No active tickets.</p>
            ) : (
              engineerWork.map((item) => {
                const inner = (
                  <>
                    <Badge variant="default" className="text-[10px] h-4 px-1.5 shrink-0">
                      Linear
                    </Badge>
                    <span className="text-xs text-muted-foreground font-mono shrink-0">
                      {item.identifier}
                    </span>
                    <span className="text-xs truncate flex-1">{item.title}</span>
                    <span className="text-[10px] shrink-0 text-muted-foreground">
                      {item.status_slug}
                    </span>
                  </>
                );
                return item.source_url ? (
                  <a
                    key={item.id}
                    href={item.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg border p-2.5 hover:bg-muted/50 transition-colors"
                  >
                    {inner}
                  </a>
                ) : (
                  <div key={item.id} className="flex items-center gap-2 rounded-lg border p-2.5">
                    {inner}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Activity this week */}
        <div className="mt-5">
          <h3 className="text-sm font-semibold mb-3">
            {i.memberCard.activityThisWeek}
          </h3>
          <WeekChart data={weekScores} />
        </div>

        {/* Blockers */}
        {memberBlockers.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-semibold mb-2">
              {i.dashboard.blockersTitle}
            </h3>
            <div className="space-y-2">
              {memberBlockers.map((blocker) => {
                const style = getSeverityStyle(blocker.stale_hours);
                return (
                  <a
                    key={blocker.id}
                    href={blocker.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-start gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50 ${style.border}`}
                  >
                    <AlertTriangle className={`size-4 mt-0.5 shrink-0 ${style.icon}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">
                        {blocker.ai_title ?? blocker.title}
                      </p>
                      {blocker.description && (
                        <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">
                          {blocker.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {blocker.stale_hours !== null && (
                        <span className={`text-[10px] ${style.icon}`}>
                          {formatStaleHours(blocker.stale_hours)}
                        </span>
                      )}
                      <Badge
                        variant="outline"
                        className="text-[10px] h-4 px-1.5"
                      >
                        {blocker.source}
                      </Badge>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="flex gap-2 mt-5 pt-4 border-t">
          {[
            { label: i.memberCard.statusSummary, prompt: i.memberCard.statusSummaryPrompt(firstName) },
            { label: i.memberCard.prepOneOnOne, prompt: i.memberCard.prepOneOnOnePrompt(firstName) },
            { label: i.memberCard.flagRisks, prompt: i.memberCard.flagRisksPrompt(firstName) },
          ].map(({ label, prompt }) => (
            <Link
              key={label}
              href={`/dashboard/chat?prefill=${encodeURIComponent(prompt)}`}
              className={buttonVariants({ variant: "outline", className: "flex-1 gap-1.5 text-xs" })}
            >
              {label}
              <ExternalLink className="size-3 shrink-0" />
            </Link>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
