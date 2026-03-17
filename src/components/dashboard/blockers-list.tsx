"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle, Clock, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { t } from "@/lib/i18n";
import type { BlockedItemWithStaleness } from "@/repositories/blockers";

const i = t();

const MAX_VISIBLE = 3;

const severityColor = {
  high: "bg-red-500",
  medium: "bg-orange-400",
  low: "bg-muted-foreground",
};

const sourceLabel: Record<string, string> = {
  linear: "Linear",
  github: "GitHub",
  slack: "Slack",
};

function getSeverity(staleHours: number | null): "high" | "medium" | "low" {
  if (staleHours === null) return "low";
  if (staleHours >= 72) return "high";
  if (staleHours >= 24) return "medium";
  return "low";
}

function formatAge(staleHours: number | null): string {
  if (staleHours === null) return "—";
  const days = Math.floor(staleHours / 24);
  const hours = staleHours % 24;
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h`;
}

function BlockerRow({ b, showBorder }: { b: BlockedItemWithStaleness; showBorder: boolean }) {
  const severity = getSeverity(b.stale_hours);
  return (
    <div className={`flex items-start gap-3 px-5 py-3 ${showBorder ? "border-b" : ""}`}>
      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${severityColor[severity]}`} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {b.source_url ? (
            <a
              href={b.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary hover:underline"
            >
              {b.ai_title ?? b.title}
            </a>
          ) : (
            b.ai_title ?? b.title
          )}
        </p>
        {b.description && (
          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{b.description}</p>
        )}
        <div className="mt-1 flex items-center gap-2">
          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
            {sourceLabel[b.source] ?? b.source}
          </Badge>
          <span className="font-mono text-xs text-muted-foreground">
            {b.identifier ?? b.source_id}
          </span>
          {b.owner_name && (
            <>
              <span className="text-xs text-muted-foreground">·</span>
              <span className="text-xs text-muted-foreground">{b.owner_name}</span>
            </>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pt-0.5">
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3" />
          {formatAge(b.stale_hours)}
        </span>
        {b.source_url && (
          <a
            href={b.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground transition-colors hover:text-primary"
            aria-label="Open source"
          >
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}

interface BlockersListProps {
  blockers: BlockedItemWithStaleness[];
}

export function BlockersList({ blockers }: BlockersListProps) {
  const [open, setOpen] = useState(false);
  const hasMore = blockers.length > MAX_VISIBLE;
  const visibleBlockers = hasMore ? blockers.slice(0, MAX_VISIBLE) : blockers;

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-0 pt-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-primary" />
            <CardTitle className="text-sm">{i.dashboard.blockersTitle}</CardTitle>
            <Badge variant="outline" className="h-5 min-w-5 rounded-full px-1.5 font-mono tabular-nums">
              {blockers.length}
            </Badge>
          </div>
          {hasMore && (
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              {i.dashboard.viewAll}
            </Button>
          )}
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {blockers.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
              <CheckCircle className="size-8 text-primary" />
              <p className="mt-3 text-sm font-medium">{i.dashboard.blockersEmptyTitle}</p>
              <p className="mt-1 text-xs text-muted-foreground">{i.dashboard.blockersEmptySubtitle}</p>
            </div>
          ) : (
            visibleBlockers.map((b, idx) => (
              <BlockerRow key={b.id} b={b} showBorder={idx < visibleBlockers.length - 1} />
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80vh] max-w-2xl overflow-hidden p-0">
          <DialogHeader className="px-8 pt-8">
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-primary" />
              {i.dashboard.blockersTitle}
              <Badge variant="outline" className="h-5 min-w-5 rounded-full px-1.5 font-mono tabular-nums">
                {blockers.length}
              </Badge>
            </DialogTitle>
            <DialogDescription className="sr-only">
              Full list of active blockers and items needing attention
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto px-8 pb-8">
            {blockers.map((b, idx) => (
              <BlockerRow key={b.id} b={b} showBorder={idx < blockers.length - 1} />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
