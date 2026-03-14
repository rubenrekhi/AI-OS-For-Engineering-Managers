import { AlertTriangle, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

const blockers = [
  {
    id: "LIN-421",
    title: "Auth service intermittent timeouts in prod",
    owner: "Marcus R.",
    source: "linear" as const,
    age: "3d 4h",
    severity: "high" as const,
  },
  {
    id: "PR-238",
    title: "Feature: Add rate limiting to webhook endpoint",
    owner: "Priya K.",
    source: "github" as const,
    age: "2d 16h",
    severity: "medium" as const,
  },
  {
    id: "LIN-418",
    title: "Data pipeline migration blocked on infra approval",
    owner: "Jake T.",
    source: "linear" as const,
    age: "4d 2h",
    severity: "high" as const,
  },
  {
    id: "PR-241",
    title: "Refactor: Consolidate API response types",
    owner: "Dana L.",
    source: "github" as const,
    age: "1d 22h",
    severity: "low" as const,
  },
];

const severityColor = {
  high: "bg-red-500",
  medium: "bg-orange-400",
  low: "bg-muted-foreground",
};

export function BlockersList() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-0 pt-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-primary" />
          <CardTitle className="text-sm">{i.dashboard.blockersTitle}</CardTitle>
          <Badge variant="outline" className="h-5 min-w-5 rounded-full px-1.5 font-mono tabular-nums">
            {blockers.length}
          </Badge>
        </div>
        <Button variant="ghost" size="sm">
          {i.dashboard.viewAll}
        </Button>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {blockers.map((b, idx) => (
          <div
            key={b.id}
            className={`flex items-center gap-3 px-5 py-3 ${idx < blockers.length - 1 ? "border-b" : ""}`}
          >
            <span className={`size-2 shrink-0 rounded-full ${severityColor[b.severity]}`} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{b.title}</p>
              <div className="mt-0.5 flex items-center gap-2">
                <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                  {b.source === "linear" ? "Linear" : "GitHub"}
                </Badge>
                <span className="font-mono text-xs text-muted-foreground">{b.id}</span>
                <span className="text-xs text-muted-foreground">·</span>
                <span className="text-xs text-muted-foreground">{b.owner}</span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" />
              {b.age}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
