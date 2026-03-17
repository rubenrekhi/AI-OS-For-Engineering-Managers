"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  FileText,
  CheckCircle,
  Loader2,
  CircleX,
  Clock,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  CalendarIcon,
  CirclePlus,
  X,
  ArrowUpDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { t } from "@/lib/i18n";
import { ReportActions } from "./report-sidebar";
import type { WeeklyReport } from "@/types/database";

const i = t();

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatWeekRange(start: string, end: string): string {
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  const sMonth = s.toLocaleDateString("en-US", { month: "short" });
  const eMonth = e.toLocaleDateString("en-US", { month: "short" });
  const year = e.getFullYear();
  if (sMonth === eMonth) return `${sMonth} ${s.getDate()}–${e.getDate()}, ${year}`;
  return `${sMonth} ${s.getDate()} – ${eMonth} ${e.getDate()}, ${year}`;
}

function formatCreatedAt(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatGenerationTime(ms: number | null): string {
  if (!ms) return "—";
  return `${(ms / 1000).toFixed(1)}s`;
}

// ─── Status config ────────────────────────────────────────────────────────────

const statuses = ["completed", "generating", "failed"] as const;
type Status = (typeof statuses)[number];

const statusConfig: Record<Status, { label: string; icon: React.ComponentType<{ className?: string }>; badgeClass: string; dotClass: string }> = {
  completed: { label: i.summary.statusCompleted, icon: CheckCircle, badgeClass: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", dotClass: "text-emerald-500" },
  generating: { label: i.summary.statusGenerating, icon: Loader2, badgeClass: "bg-blue-500/10 text-blue-500 border-blue-500/20", dotClass: "text-blue-500" },
  failed: { label: i.summary.statusFailed, icon: CircleX, badgeClass: "bg-red-500/10 text-red-500 border-red-500/20", dotClass: "text-red-500" },
};

// ─── Risk level helpers ───────────────────────────────────────────────────────

const riskLevels = ["high", "medium", "none"] as const;
type RiskLevel = (typeof riskLevels)[number];

function getReportRiskLevels(report: WeeklyReport): Set<RiskLevel> {
  const levels = new Set<RiskLevel>();
  if (report.status !== "completed") {
    levels.add("none");
    return levels;
  }
  const risks = report.report_data.keyRisks;
  if (risks.some((r) => r.severity === "high")) levels.add("high");
  if (risks.some((r) => r.severity === "medium")) levels.add("medium");
  if (levels.size === 0) levels.add("none");
  return levels;
}

const riskConfig: Record<RiskLevel, { label: string; dotClass: string }> = {
  high: { label: i.summary.highRisk, dotClass: "text-red-500" },
  medium: { label: i.summary.mediumRisk, dotClass: "text-orange-400" },
  none: { label: i.summary.noRisk, dotClass: "text-muted-foreground" },
};

// ─── Quarter helpers ──────────────────────────────────────────────────────────

const quarters = ["Q1", "Q2", "Q3", "Q4"] as const;
type Quarter = (typeof quarters)[number];

function getReportQuarter(report: WeeklyReport): Quarter {
  const month = new Date(report.created_at).getMonth(); // 0-11
  if (month < 3) return "Q1";
  if (month < 6) return "Q2";
  if (month < 9) return "Q3";
  return "Q4";
}

// ─── Sort helpers ─────────────────────────────────────────────────────────────

type SortField = "period" | "created" | "status";
type SortDir = "asc" | "desc";

function sortReports(reports: WeeklyReport[], field: SortField, dir: SortDir): WeeklyReport[] {
  const sorted = [...reports];
  const m = dir === "asc" ? 1 : -1;
  sorted.sort((a, b) => {
    if (field === "period") return m * (a.reporting_period_start.localeCompare(b.reporting_period_start));
    if (field === "created") return m * (a.created_at.localeCompare(b.created_at));
    // status: completed < generating < failed
    const order: Record<string, number> = { completed: 0, generating: 1, failed: 2 };
    return m * ((order[a.status] ?? 0) - (order[b.status] ?? 0));
  });
  return sorted;
}

// ─── Filter Popover ───────────────────────────────────────────────────────────

function FilterPopover<T extends string>({
  label,
  options,
  selected,
  onToggle,
  renderOption,
}: {
  label: string;
  options: readonly T[];
  selected: Set<T>;
  onToggle: (value: T) => void;
  renderOption: (value: T) => React.ReactNode;
}) {
  const [search, setSearch] = useState("");
  const filtered = options.filter((o) =>
    o.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm">
            <CirclePlus className="size-3.5" />
            {label}
            {selected.size > 0 && (
              <>
                <Separator orientation="vertical" className="mx-0.5 h-4" />
                <Badge variant="outline" className="rounded-sm px-1 font-mono text-[10px]">
                  {selected.size}
                </Badge>
              </>
            )}
          </Button>
        }
      />
      <PopoverContent align="start" className="w-52 p-0">
        <div className="p-2">
          <Input
            placeholder={`Search ${label.toLowerCase()}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-7 text-xs"
          />
        </div>
        <Separator />
        <div className="max-h-48 overflow-y-auto p-1">
          {filtered.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onToggle(option)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted"
            >
              <Checkbox checked={selected.has(option)} />
              {renderOption(option)}
            </button>
          ))}
        </div>
        {selected.size > 0 && (
          <>
            <Separator />
            <div className="p-1">
              <button
                type="button"
                onClick={() => { for (const o of options) if (selected.has(o)) onToggle(o); }}
                className="w-full rounded-md px-2 py-1.5 text-center text-xs hover:bg-muted"
              >
                {i.summary.clearFilters}
              </button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface ReportListProps {
  reports: WeeklyReport[];
  lastGeneratedAt: string | null;
}

export function ReportList({ reports, lastGeneratedAt }: ReportListProps) {
  const router = useRouter();

  // Filters
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [riskFilter, setRiskFilter] = useState<Set<RiskLevel>>(new Set());
  const [quarterFilter, setQuarterFilter] = useState<Set<Quarter>>(new Set());

  // Sort
  const [sortField, setSortField] = useState<SortField>("created");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Pagination
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  function toggleRisk(r: RiskLevel) {
    setRiskFilter((prev) => {
      const next = new Set(prev);
      next.has(r) ? next.delete(r) : next.add(r);
      return next;
    });
    setPage(1);
  }

  function toggleQuarter(q: Quarter) {
    setQuarterFilter((prev) => {
      const next = new Set(prev);
      next.has(q) ? next.delete(q) : next.add(q);
      return next;
    });
    setPage(1);
  }

  function clearAll() {
    setRiskFilter(new Set());
    setQuarterFilter(new Set());
    setDateRange(undefined);
    setSortField("created");
    setSortDir("desc");
    setPage(1);
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
    setPage(1);
  }

  const filtered = useMemo(() => {
    let result = reports;

    if (dateRange?.from || dateRange?.to) {
      result = result.filter((r) => {
        const created = new Date(r.created_at);
        if (dateRange.from && created < dateRange.from) return false;
        if (dateRange.to) {
          const endOfDay = new Date(dateRange.to);
          endOfDay.setHours(23, 59, 59, 999);
          if (created > endOfDay) return false;
        }
        return true;
      });
    }

    if (riskFilter.size > 0) {
      result = result.filter((r) => {
        const levels = getReportRiskLevels(r);
        for (const l of riskFilter) {
          if (levels.has(l)) return true;
        }
        return false;
      });
    }

    if (quarterFilter.size > 0) {
      result = result.filter((r) => quarterFilter.has(getReportQuarter(r)));
    }

    return sortReports(result, sortField, sortDir);
  }, [reports, dateRange, riskFilter, quarterFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const paginated = filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage);
  const hasDateFilter = dateRange?.from != null || dateRange?.to != null;
  const hasFilters = riskFilter.size > 0 || quarterFilter.size > 0 || hasDateFilter;

  if (reports.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
        <FileText className="size-10 text-muted-foreground/40" />
        <p className="mt-3 text-sm font-medium">{i.summary.noReportsYet}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {i.summary.noReportsYetDescription}
        </p>
        <div className="mt-5">
          <ReportActions lastGeneratedAt={lastGeneratedAt} />
        </div>
      </Card>
    );
  }

  return (
    <div className="w-full space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(!hasDateFilter && "text-muted-foreground")}
                >
                  <CalendarIcon className="size-3.5" />
                  {dateRange?.from ? (
                    dateRange.to ? (
                      <>
                        {format(dateRange.from, "LLL dd, y")} –{" "}
                        {format(dateRange.to, "LLL dd, y")}
                      </>
                    ) : (
                      format(dateRange.from, "LLL dd, y")
                    )
                  ) : (
                    i.summary.dateRange
                  )}
                </Button>
              }
            />
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="range"
                defaultMonth={dateRange?.from}
                selected={dateRange}
                onSelect={(range) => { setDateRange(range); setPage(1); }}
                numberOfMonths={2}
              />
              {hasDateFilter && (
                <div className="border-t p-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => { setDateRange(undefined); setPage(1); }}
                  >
                    {i.summary.clearDates}
                  </Button>
                </div>
              )}
            </PopoverContent>
          </Popover>

          <FilterPopover
            label={i.summary.risk}
            options={riskLevels}
            selected={riskFilter}
            onToggle={toggleRisk}
            renderOption={(r) => {
              const cfg = riskConfig[r];
              return (
                <span className="flex items-center gap-1.5">
                  <span className={`size-2 rounded-full bg-current ${cfg.dotClass}`} />
                  {cfg.label}
                </span>
              );
            }}
          />

          <FilterPopover
            label={i.summary.quarter}
            options={quarters}
            selected={quarterFilter}
            onToggle={toggleQuarter}
            renderOption={(q) => <span>{q}</span>}
          />

          {hasFilters && (
            <>
              <Separator orientation="vertical" className="h-5" />
              <Button variant="ghost" size="sm" onClick={clearAll}>
                <X className="size-3" />
                {i.summary.reset}
              </Button>
            </>
          )}
        </div>

        <ReportActions lastGeneratedAt={lastGeneratedAt} />
      </div>

      {/* Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4 w-[180px]">
                <button type="button" onClick={() => toggleSort("created")} className="inline-flex items-center gap-1">
                  {i.summary.colCreated}
                  <ArrowUpDown className="size-3 text-muted-foreground" />
                </button>
              </TableHead>
              <TableHead className="w-[70px]">{i.summary.colShipped}</TableHead>
              <TableHead className="w-[70px]">{i.summary.colBlocked}</TableHead>
              <TableHead className="w-[80px]">{i.summary.colHighRisk}</TableHead>
              <TableHead className="w-[80px]">{i.summary.colMedRisk}</TableHead>
              <TableHead className="w-[160px]">
                <button type="button" onClick={() => toggleSort("period")} className="inline-flex items-center gap-1">
                  {i.summary.colWeek}
                  <ArrowUpDown className="size-3 text-muted-foreground" />
                </button>
              </TableHead>
              <TableHead className="w-[100px]">
                <button type="button" onClick={() => toggleSort("status")} className="inline-flex items-center gap-1">
                  {i.summary.colStatus}
                  <ArrowUpDown className="size-3 text-muted-foreground" />
                </button>
              </TableHead>
              <TableHead className="w-[60px] text-right pr-4">{i.summary.colTime}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  {i.summary.noReportsMatch}
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((report) => {
                const status = statusConfig[report.status];
                const StatusIcon = status.icon;
                const weekRange = formatWeekRange(report.reporting_period_start, report.reporting_period_end);
                const { whatShipped, whatsBlocked, keyRisks } = report.report_data;
                const isClickable = report.status === "completed";

                return (
                  <TableRow
                    key={report.id}
                    className={isClickable ? "cursor-pointer" : ""}
                    onClick={() => isClickable && router.push(`/dashboard/summary/${report.id}`)}
                  >
                    <TableCell className="pl-4 text-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="size-3" />
                        {formatCreatedAt(report.created_at)}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {report.status === "completed" ? whatShipped.length : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {report.status === "completed" ? whatsBlocked.length : "—"}
                    </TableCell>
                    <TableCell>
                      {report.status === "completed" ? (
                        (() => {
                          const count = keyRisks.filter((r) => r.severity === "high").length;
                          return count > 0 ? (
                            <span className="flex items-center gap-1.5 text-xs text-red-500">
                              <span className="size-2 rounded-full bg-red-500" />
                              {count}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">0</span>
                          );
                        })()
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {report.status === "completed" ? (
                        (() => {
                          const count = keyRisks.filter((r) => r.severity === "medium").length;
                          return count > 0 ? (
                            <span className="flex items-center gap-1.5 text-xs text-orange-400">
                              <span className="size-2 rounded-full bg-orange-400" />
                              {count}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">0</span>
                          );
                        })()
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {weekRange}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`gap-1 px-1.5 py-0 text-[10px] ${status.badgeClass}`}
                      >
                        <StatusIcon className={`size-2.5 ${report.status === "generating" ? "animate-spin" : ""}`} />
                        {status.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right pr-4 text-muted-foreground">
                      {formatGenerationTime(report.generation_time_ms)}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
          <span>
            {i.summary.reportCount(filtered.length, reports.length)}
          </span>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs">{i.dashboard.rowsPerPage}</span>
              <Select
                value={String(rowsPerPage)}
                onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}
              >
                <SelectTrigger className="h-7 w-16 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5</SelectItem>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <span className="text-xs">
              {i.dashboard.page} {page} {i.dashboard.of} {totalPages}
            </span>
            <div className="flex gap-1">
              <Button variant="outline" size="icon-xs" disabled={page <= 1} onClick={() => setPage(1)}>
                <ChevronsLeft className="size-3" />
              </Button>
              <Button variant="outline" size="icon-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="size-3" />
              </Button>
              <Button variant="outline" size="icon-xs" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight className="size-3" />
              </Button>
              <Button variant="outline" size="icon-xs" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>
                <ChevronsRight className="size-3" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

    </div>
  );
}
