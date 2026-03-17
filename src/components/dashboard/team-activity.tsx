"use client";

import { useState } from "react";
import {
  Users,
  Clock,
  Search,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { t } from "@/lib/i18n";
import type { ActiveWorkItem, EngineerDailyActivity, TeamActivity as TeamActivityData } from "@/types/database";
import type { BlockedItemWithStaleness } from "@/repositories/blockers";
import { TeamMemberCardModal } from "./team-member-card-modal";

const i = t();

type EnrichedMember = TeamActivityData & { status: "active" | "idle" };

type SortColumn = "engineer" | "open_tickets" | "open_prs" | null;
type SortDirection = "asc" | "desc";

interface TeamActivityProps {
  members: EnrichedMember[];
  blockedEngineerIds: string[];
  blockers: BlockedItemWithStaleness[];
  teamName: string;
  activeWork: ActiveWorkItem[];
  weekActivity: EngineerDailyActivity[];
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
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function filterMembers(members: EnrichedMember[], filter: string, blockedIds: Set<string>) {
  switch (filter) {
    case "high-load":
      return members.filter((m) => m.open_tickets >= 5 || m.open_prs >= 3);
    case "blocked":
      return members.filter((m) => blockedIds.has(m.engineer_id));
    case "recent":
      return members.filter((m) => m.status === "active");
    default:
      return members;
  }
}

export function TeamActivity({ members, blockedEngineerIds, blockers, teamName, activeWork, weekActivity }: TeamActivityProps) {
  const [filter, setFilter] = useState(["all"]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [sortColumn, setSortColumn] = useState<SortColumn>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [selectedMember, setSelectedMember] = useState<EnrichedMember | null>(null);

  function handleSort(column: SortColumn) {
    if (sortColumn === column) {
      if (sortDirection === "asc") {
        setSortDirection("desc");
      } else {
        setSortColumn(null);
        setSortDirection("asc");
      }
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
    setPage(1);
  }

  function SortIcon({ column }: { column: SortColumn }) {
    if (sortColumn !== column) return <ArrowUpDown className="size-3 text-muted-foreground/50" />;
    if (sortDirection === "asc") return <ArrowUp className="size-3" />;
    return <ArrowDown className="size-3" />;
  }

  const blockedIds = new Set(blockedEngineerIds);
  const highLoadCount = members.filter((m) => m.open_tickets >= 5 || m.open_prs >= 3).length;
  const blockedCount = members.filter((m) => blockedIds.has(m.engineer_id)).length;

  const filters = [
    { value: "all", label: i.dashboard.allMembers },
    { value: "high-load", label: i.dashboard.highLoad, count: highLoadCount || undefined },
    { value: "blocked", label: i.dashboard.blocked, count: blockedCount || undefined },
    { value: "recent", label: i.dashboard.recentlyActive },
  ];

  const activeFilter = filter[0] ?? "all";
  const filtered = filterMembers(members, activeFilter, blockedIds).filter((m) =>
    m.display_name.toLowerCase().includes(search.toLowerCase())
  );

  const sorted = sortColumn
    ? [...filtered].sort((a, b) => {
        let cmp = 0;
        switch (sortColumn) {
          case "engineer":
            cmp = a.display_name.localeCompare(b.display_name);
            break;
          case "open_tickets":
            cmp = a.open_tickets - b.open_tickets;
            break;
          case "open_prs":
            cmp = a.open_prs - b.open_prs;
            break;
        }
        return sortDirection === "desc" ? -cmp : cmp;
      })
    : filtered;

  const totalPages = Math.max(1, Math.ceil(sorted.length / rowsPerPage));
  const paginated = sorted.slice((page - 1) * rowsPerPage, page * rowsPerPage);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-primary" />
          <CardTitle className="text-sm">{i.dashboard.teamActivity}</CardTitle>
          <Badge variant="outline" className="h-5 rounded-full px-1.5 font-mono text-[10px] tabular-nums">
            {members.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div className="flex items-center justify-between border-b px-5 pt-1 pb-4">
          <ToggleGroup
            value={filter}
            onValueChange={(v) => { if (v.length > 0) { setFilter(v.slice(-1)); setPage(1); } }}
            className="gap-0 rounded-lg border p-0.5"
          >
            {filters.map((f) => (
              <ToggleGroupItem
                key={f.value}
                value={f.value}
                size="sm"
                style={{ borderRadius: 'var(--radius-md)' }}
                className="gap-1.5 px-3 text-xs aria-pressed:bg-primary/10 aria-pressed:text-primary aria-pressed:hover:bg-primary/10 aria-pressed:hover:text-primary"
              >
                {f.label}
                {f.count != null && (
                  <Badge variant="secondary" className="h-4 min-w-4 rounded-full px-1 text-[9px]">
                    {f.count}
                  </Badge>
                )}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={i.dashboard.searchEngineers}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="h-8 w-48 pl-8 text-xs"
            />
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5">
                <button
                  type="button"
                  onClick={() => handleSort("engineer")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  {i.dashboard.engineer}
                  <SortIcon column="engineer" />
                </button>
              </TableHead>
              <TableHead>
                <button
                  type="button"
                  onClick={() => handleSort("open_tickets")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  {i.dashboard.openTickets}
                  <SortIcon column="open_tickets" />
                </button>
              </TableHead>
              <TableHead>
                <button
                  type="button"
                  onClick={() => handleSort("open_prs")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  {i.dashboard.openPRs}
                  <SortIcon column="open_prs" />
                </button>
              </TableHead>
              <TableHead>{i.dashboard.lastActivity}</TableHead>
              <TableHead className="pr-5">{i.dashboard.status}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map((m) => (
              <TableRow key={m.engineer_id} className="cursor-pointer" onClick={() => setSelectedMember(m)}>
                <TableCell className="pl-5">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-7">
                      <AvatarFallback className="text-[10px]">
                        {getInitials(m.display_name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium">{m.display_name}</span>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-sm">
                  {m.open_tickets}
                </TableCell>
                <TableCell className="font-mono text-sm">
                  {m.open_prs}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3" />
                    {formatRelativeTime(m.last_activity_at)}
                  </div>
                </TableCell>
                <TableCell className="pr-5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`size-1.5 rounded-full ${
                        m.status === "active" ? "bg-emerald-500" : "bg-muted-foreground"
                      }`}
                    />
                    <span
                      className={`text-xs font-medium ${
                        m.status === "active"
                          ? "text-emerald-500"
                          : "text-muted-foreground"
                      }`}
                    >
                      {m.status === "active" ? i.dashboard.active : i.dashboard.idle}
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t px-5 py-3 text-sm text-muted-foreground">
          <span>
            {sorted.length} {i.dashboard.engineers}
          </span>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs">{i.dashboard.rowsPerPage}</span>
              <Select
                value={String(rowsPerPage)}
                onValueChange={(v) => {
                  setRowsPerPage(Number(v));
                  setPage(1);
                }}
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
      </CardContent>
      <TeamMemberCardModal
        member={selectedMember}
        open={selectedMember !== null}
        onOpenChange={(open) => { if (!open) setSelectedMember(null); }}
        blockers={blockers}
        teamName={teamName}
        activeWork={activeWork}
        weekActivity={weekActivity}
      />
    </Card>
  );
}
