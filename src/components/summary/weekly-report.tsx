"use client";

import { useState } from "react";
import Link from "next/link";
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
  ArrowLeft,
  Clock,
  Cpu,
  Zap,
  ShieldAlert,
  Package,
  Ban,
  Target,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { t } from "@/lib/i18n";
import type { WeeklyReport as WeeklyReportType } from "@/types/database";

const i = t();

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

function formatGenerationTime(ms: number | null): string {
  if (!ms) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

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

function StatCard({
  icon: Icon,
  iconClassName,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border px-4 py-3">
      <div className="flex size-8 items-center justify-center rounded-md bg-primary/10">
        <Icon className={`size-4 ${iconClassName}`} />
      </div>
      <div>
        <p className="text-2xl font-bold tabular-nums leading-none">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

interface WeeklyReportProps {
  report: WeeklyReportType;
}

export function WeeklyReport({ report }: WeeklyReportProps) {
  const { whatShipped, whatsBlocked, keyRisks, nextPriorities } =
    report.report_data;

  const periodStart = new Date(report.reporting_period_start + "T00:00:00");
  const periodEnd = new Date(report.reporting_period_end + "T00:00:00");
  const created = new Date(report.created_at);

  const dateRange = `Week of ${periodStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })}–${periodEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
  const generatedAt = created.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/dashboard/summary"
          className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3" />
          {i.summary.backToReports}
        </Link>

        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-2xl font-bold">{dateRange}</h2>
              <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="size-3" />
                  {generatedAt}
                </span>
                {report.generation_time_ms && (
                  <>
                    <Separator orientation="vertical" className="h-3" />
                    <span className="flex items-center gap-1">
                      <Zap className="size-3" />
                      {formatGenerationTime(report.generation_time_ms)}
                    </span>
                  </>
                )}
                {report.model_used && (
                  <>
                    <Separator orientation="vertical" className="h-3" />
                    <span className="flex items-center gap-1">
                      <Cpu className="size-3" />
                      {report.model_used}
                    </span>
                  </>
                )}
              </div>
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
      </div>

      <div className="grid grid-cols-4 gap-3">
        <StatCard
          icon={Package}
          iconClassName="text-emerald-500"
          label={i.summary.shipped}
          value={whatShipped.length}
        />
        <StatCard
          icon={Ban}
          iconClassName="text-red-500"
          label={i.summary.blocked}
          value={whatsBlocked.length}
        />
        <StatCard
          icon={ShieldAlert}
          iconClassName="text-amber-500"
          label={i.summary.risks}
          value={keyRisks.length}
        />
        <StatCard
          icon={Target}
          iconClassName="text-primary"
          label={i.summary.priorities}
          value={nextPriorities.length}
        />
      </div>

      <ReportSection
        icon={CheckCircle}
        iconClassName="text-emerald-500"
        title={i.summary.whatShipped}
        count={whatShipped.length}
      >
        {whatShipped.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-muted-foreground">
            {i.summary.noItems}
          </p>
        ) : (
          whatShipped.map((item, idx) => (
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
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.owner}</p>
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
          ))
        )}
      </ReportSection>

      <ReportSection
        icon={CircleAlert}
        iconClassName="text-red-500"
        title={i.summary.whatsBlocked}
        count={whatsBlocked.length}
      >
        {whatsBlocked.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-muted-foreground">
            {i.summary.noItems}
          </p>
        ) : (
          whatsBlocked.map((item, idx) => {
            const sev = staleSeverity(item.staleHours);
            return (
              <div
                key={idx}
                className={`flex items-start gap-3 px-5 py-3.5 ${idx < whatsBlocked.length - 1 ? "border-b" : ""}`}
              >
                <Badge
                  variant="outline"
                  className={`mt-0.5 shrink-0 rounded-sm px-1.5 py-0 text-[10px] font-medium ${severityBadge[sev]}`}
                >
                  {sev}
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.owner}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.reason}
                  </p>
                  {item.staleHours != null && item.staleHours > 0 && (
                    <p className="mt-1 text-[10px] text-muted-foreground/70">
                      {i.summary.staleFor} {item.staleHours} {i.summary.hours}
                    </p>
                  )}
                </div>
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 shrink-0 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            );
          })
        )}
      </ReportSection>

      <ReportSection
        icon={TriangleAlert}
        iconClassName="text-amber-500"
        title={i.summary.keyRisks}
        count={keyRisks.length}
      >
        {keyRisks.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-muted-foreground">
            {i.summary.noItems}
          </p>
        ) : (
          keyRisks.map((risk, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 px-5 py-3.5 ${idx < keyRisks.length - 1 ? "border-b" : ""}`}
            >
              <span
                className={`mt-1.5 size-2 shrink-0 rounded-full ${severityColor[risk.severity]}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm leading-relaxed">{risk.description}</p>
                  <Badge
                    variant="outline"
                    className={`shrink-0 px-1.5 py-0 text-[10px] ${severityBadge[risk.severity]}`}
                  >
                    {risk.severity}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {risk.evidence}
                </p>
              </div>
            </div>
          ))
        )}
      </ReportSection>

      <ReportSection
        icon={Crosshair}
        iconClassName="text-primary"
        title={i.summary.nextPriorities}
        count={nextPriorities.length}
      >
        {nextPriorities.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-muted-foreground">
            {i.summary.noItems}
          </p>
        ) : (
          nextPriorities.map((priority, idx) => (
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
          ))
        )}
      </ReportSection>
    </div>
  );
}
