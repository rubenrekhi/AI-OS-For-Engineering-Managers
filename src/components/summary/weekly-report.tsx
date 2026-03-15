"use client";

import { useState } from "react";
import {
  CheckCircle,
  CircleAlert,
  TriangleAlert,
  Crosshair,
  ChevronDown,
  Copy,
  Download,
  Send,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import type { WeeklyReport as WeeklyReportType } from "@/types/database";

const i = t();

const mockReport: WeeklyReportType = {
  id: "rpt-001",
  report_data: {
    whatShipped: [
      {
        title: "Auth service redesign — phase 1",
        owner: "Marcus R.",
        sourceUrl: "https://linear.app/team/LIN-389",
        type: "ticket",
      },
      {
        title: "Auth service redesign — phase 2 (token refresh)",
        owner: "Marcus R.",
        sourceUrl: "https://linear.app/team/LIN-390",
        type: "ticket",
      },
      {
        title: "feat: webhook delivery retry with exponential backoff",
        owner: "Priya K.",
        sourceUrl: "https://github.com/org/repo/pull/229",
        type: "pr",
      },
      {
        title: "feat: rate limiting middleware for all API routes",
        owner: "Jake T.",
        sourceUrl: "https://github.com/org/repo/pull/231",
        type: "pr",
      },
      {
        title: "Remove legacy user session endpoints",
        owner: "Dana L.",
        sourceUrl: "https://linear.app/team/LIN-401",
        type: "ticket",
      },
    ],
    whatsBlocked: [
      {
        title: "Auth service intermittent timeouts — awaiting infra",
        owner: "Marcus R.",
        reason:
          "Waiting for infrastructure team to provision new compute resources",
        sourceUrl: "https://linear.app/team/LIN-421",
        staleHours: 76,
      },
      {
        title: "Data pipeline migration — infra approval pending 4d",
        owner: "Jake T.",
        reason: "Infra team backlogged, approval queue estimated 2 more days",
        sourceUrl: "https://linear.app/team/LIN-418",
        staleHours: 98,
      },
      {
        title: "Rate limiting PR — 2nd review needed",
        owner: "Priya K.",
        reason: "Reviewer on PTO, returns Monday",
        sourceUrl: "https://github.com/org/repo/pull/238",
        staleHours: 52,
      },
    ],
    keyRisks: [
      {
        description:
          "Data pipeline migration has been blocked 4 days with no resolution signal — escalation recommended before sprint end.",
        evidence: "LIN-418 blocked since Mar 10, no status updates in 48h",
        severity: "high",
      },
      {
        description:
          "Anita Patel has 6 open tickets; highest open load on the team. Risk of spillover into next sprint.",
        evidence: "6 open tickets vs team avg of 3.2",
        severity: "medium",
      },
      {
        description:
          "No test coverage added in PR-238 — potential quality risk if merged as-is.",
        evidence: "PR diff shows 0 test files changed, coverage delta -2.1%",
        severity: "medium",
      },
    ],
    nextPriorities: [
      {
        title: "Escalate data pipeline migration blocker",
        rationale:
          "Blocked 4 days with no resolution signal, risk of sprint spillover",
        sourceUrl: "https://linear.app/team/LIN-418",
      },
      {
        title: "Reassign PR-238 review to available reviewer",
        rationale:
          "Current reviewer on PTO until Monday, PR has been stale 52 hours",
        sourceUrl: "https://github.com/org/repo/pull/238",
      },
      {
        title: "Rebalance Anita's ticket load",
        rationale:
          "Highest open ticket count on team, risk of burnout and missed deadlines",
      },
      {
        title: "Complete auth service phase 2 testing",
        rationale:
          "Phase 1 shipped, phase 2 token refresh needs integration testing before deploy",
        sourceUrl: "https://linear.app/team/LIN-390",
      },
    ],
  },
  reporting_period_start: "2026-03-10",
  reporting_period_end: "2026-03-14",
  model_used: "claude-sonnet-4-5-20250514",
  generation_time_ms: 8432,
  status: "completed",
  error_message: null,
  created_at: "2026-03-14T09:02:00Z",
};

function staleSeverity(hours?: number): "high" | "medium" | "low" {
  if (!hours) return "low";
  if (hours > 72) return "high";
  if (hours > 24) return "medium";
  return "low";
}

const severityColor = {
  high: "bg-red-500",
  medium: "bg-orange-400",
  low: "bg-muted-foreground",
};

const severityBadge = {
  high: "bg-red-500/15 text-red-500 border-red-500/20",
  medium: "bg-orange-400/15 text-orange-500 border-orange-400/20",
  low: "bg-muted text-muted-foreground border-border",
};

function ReportSection({
  icon: Icon,
  iconClassName,
  title,
  count,
  defaultOpen = true,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  title: string;
  count: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-5 py-3.5"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-md bg-primary/10">
            <Icon className={`size-3.5 ${iconClassName}`} />
          </div>
          <span className="text-sm font-semibold">{title}</span>
          <Badge
            variant="outline"
            className="h-5 min-w-5 rounded-full px-1.5 font-mono tabular-nums"
          >
            {count}
          </Badge>
        </div>
        <ChevronDown
          className={`size-4 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && <CardContent className="-mt-3 px-0 pb-0">{children}</CardContent>}
    </Card>
  );
}

export function WeeklyReport() {
  const report = mockReport;
  const { whatShipped, whatsBlocked, keyRisks, nextPriorities } =
    report.report_data;

  const periodStart = new Date(
    report.reporting_period_start + "T00:00:00",
  );
  const periodEnd = new Date(report.reporting_period_end + "T00:00:00");
  const created = new Date(report.created_at);

  const dateRange = `Week of ${periodStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })}–${periodEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  const generatedAt = `Platform Team · Generated ${created.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${created.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold">{dateRange}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{generatedAt}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Copy className="size-3.5" />
              {i.summary.copy}
            </Button>
            <Button variant="outline" size="sm">
              <Download className="size-3.5" />
              {i.summary.export}
            </Button>
            <Button variant="default" size="sm">
              <Send className="size-3.5" />
              {i.summary.sendToSlack}
            </Button>
          </div>
        </div>
      </Card>

      <ReportSection
        icon={CheckCircle}
        iconClassName="text-emerald-500"
        title={i.summary.whatShipped}
        count={whatShipped.length}
      >
        {whatShipped.map((item, idx) => (
          <div
            key={idx}
            className={`flex items-center gap-3 px-5 py-3 ${idx < whatShipped.length - 1 ? "border-b" : ""}`}
          >
            <Badge
              variant="outline"
              className={`shrink-0 px-1.5 py-0 text-[10px] ${
                item.type === "ticket"
                  ? "border-blue-500/30 bg-blue-500/10 text-blue-500"
                  : "border-muted-foreground/30 bg-muted text-muted-foreground"
              }`}
            >
              {item.type === "ticket" ? "Linear" : "GitHub"}
            </Badge>
            <p className="min-w-0 flex-1 truncate text-sm">{item.title}</p>
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
            >
              <ExternalLink className="size-3.5" />
            </a>
          </div>
        ))}
      </ReportSection>

      <ReportSection
        icon={CircleAlert}
        iconClassName="text-red-500"
        title={i.summary.whatsBlocked}
        count={whatsBlocked.length}
      >
        {whatsBlocked.map((item, idx) => {
          const sev = staleSeverity(item.staleHours);
          return (
            <div
              key={idx}
              className={`flex items-center gap-3 px-5 py-3 ${idx < whatsBlocked.length - 1 ? "border-b" : ""}`}
            >
              <Badge
                variant="outline"
                className={`shrink-0 rounded-sm px-1.5 py-0 text-[10px] font-medium ${severityBadge[sev]}`}
              >
                {sev}
              </Badge>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{item.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {item.reason}
                </p>
              </div>
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
              >
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          );
        })}
      </ReportSection>

      <ReportSection
        icon={TriangleAlert}
        iconClassName="text-amber-500"
        title={i.summary.keyRisks}
        count={keyRisks.length}
      >
        {keyRisks.map((risk, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-3 px-5 py-3.5 ${idx < keyRisks.length - 1 ? "border-b" : ""}`}
          >
            <span
              className={`mt-1.5 size-2 shrink-0 rounded-full ${severityColor[risk.severity]}`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-relaxed">{risk.description}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {risk.evidence}
              </p>
            </div>
          </div>
        ))}
      </ReportSection>

      <ReportSection
        icon={Crosshair}
        iconClassName="text-primary"
        title={i.summary.nextPriorities}
        count={nextPriorities.length}
      >
        {nextPriorities.map((priority, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-3 px-5 py-3.5 ${idx < nextPriorities.length - 1 ? "border-b" : ""}`}
          >
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
              {idx + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium">{priority.title}</p>
                {priority.sourceUrl && (
                  <a
                    href={priority.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {priority.rationale}
              </p>
            </div>
          </div>
        ))}
      </ReportSection>
    </div>
  );
}
