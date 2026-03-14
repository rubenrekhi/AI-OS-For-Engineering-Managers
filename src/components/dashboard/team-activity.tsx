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

const i = t();

const teamMembers = [
  { name: "Marcus Rivera", openTickets: 3, openPRs: 2, lastActivity: "12 min ago", status: "active" as const },
  { name: "Priya Kapoor", openTickets: 5, openPRs: 1, lastActivity: "47 min ago", status: "active" as const },
  { name: "Jake Thompson", openTickets: 2, openPRs: 0, lastActivity: "3h ago", status: "idle" as const },
  { name: "Dana Lee", openTickets: 4, openPRs: 3, lastActivity: "28 min ago", status: "active" as const },
  { name: "Chris Walsh", openTickets: 1, openPRs: 1, lastActivity: "1h ago", status: "active" as const },
  { name: "Anita Patel", openTickets: 6, openPRs: 2, lastActivity: "15 min ago", status: "active" as const },
  { name: "Tom Okafor", openTickets: 2, openPRs: 1, lastActivity: "5h ago", status: "idle" as const },
];

const filters = [
  { value: "all", label: i.dashboard.allMembers },
  { value: "high-load", label: i.dashboard.highLoad, count: 2 },
  { value: "blocked", label: i.dashboard.blocked, count: 2 },
  { value: "recent", label: i.dashboard.recentlyActive },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function filterMembers(filter: string) {
  switch (filter) {
    case "high-load":
      return teamMembers.filter((m) => m.openTickets >= 5 || m.openPRs >= 3);
    case "blocked":
      return teamMembers.filter((m) => m.status === "idle");
    case "recent":
      return teamMembers.filter((m) => m.status === "active");
    default:
      return teamMembers;
  }
}

export function TeamActivity() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);

  const filtered = filterMembers(filter).filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const paginated = filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-primary" />
          <CardTitle className="text-sm">{i.dashboard.teamActivity}</CardTitle>
          <Badge variant="outline" className="h-5 rounded-full px-1.5 font-mono text-[10px] tabular-nums">
            {teamMembers.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div className="flex items-center justify-between border-b px-5 pt-1 pb-4">
          <ToggleGroup
            type="single"
            value={filter}
            onValueChange={(v) => v && setFilter(v)}
            className="gap-0 rounded-lg border p-0.5"
          >
            {filters.map((f) => (
              <ToggleGroupItem
                key={f.value}
                value={f.value}
                size="sm"
                className="gap-1.5 rounded-md px-3 text-xs aria-pressed:bg-primary/10 aria-pressed:text-primary aria-pressed:hover:bg-primary/10 aria-pressed:hover:text-primary"
              >
                {f.label}
                {f.count && (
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
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-48 pl-8 text-xs"
            />
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5">{i.dashboard.engineer}</TableHead>
              <TableHead>{i.dashboard.openTickets}</TableHead>
              <TableHead>{i.dashboard.openPRs}</TableHead>
              <TableHead>{i.dashboard.lastActivity}</TableHead>
              <TableHead className="pr-5">{i.dashboard.status}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map((m) => (
              <TableRow key={m.name}>
                <TableCell className="pl-5">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-7">
                      <AvatarFallback className="text-[10px]">
                        {getInitials(m.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium">{m.name}</span>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-sm">
                  {m.openTickets}
                </TableCell>
                <TableCell className="font-mono text-sm">
                  {m.openPRs}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3" />
                    {m.lastActivity}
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
            {filtered.length} {i.dashboard.engineers}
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
                <SelectTrigger className="h-7 w-16 border-primary/30 text-xs text-primary">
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
              <Button variant="outline" size="icon-xs" className="border-primary/30 text-primary" disabled={page <= 1} onClick={() => setPage(1)}>
                <ChevronsLeft className="size-3" />
              </Button>
              <Button variant="outline" size="icon-xs" className="border-primary/30 text-primary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="size-3" />
              </Button>
              <Button variant="outline" size="icon-xs" className="border-primary/30 text-primary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight className="size-3" />
              </Button>
              <Button variant="outline" size="icon-xs" className="border-primary/30 text-primary" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>
                <ChevronsRight className="size-3" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
