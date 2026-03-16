import {
  Zap,
  CheckCircle,
  GitPullRequest,
  AlertTriangle,
  Star,
  FileText,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import type { DashboardMetrics, TeamActivity } from "@/types/database";
import type { BlockedItemWithStaleness } from "@/repositories/blockers";

const i = t();

interface DeliveryPulseProps {
  metrics: (DashboardMetrics & {
    prs_percentage_change: number | null;
    tickets_percentage_change: number | null;
  }) | null;
  blockers: BlockedItemWithStaleness[];
  activity: TeamActivity[];
}

export function DeliveryPulse({ metrics, blockers, activity }: DeliveryPulseProps) {
  const shippedTickets = metrics?.tickets_completed_this_week ?? 0;
  const shippedPrs = metrics?.prs_merged_this_week ?? 0;

  const inProgressTickets = activity.reduce((sum, a) => sum + a.open_tickets, 0);
  const inProgressPrs = activity.reduce((sum, a) => sum + a.open_prs, 0);

  const blockedTickets = blockers.filter((b) => b.source === "linear" || b.source === "slack").length;
  const blockedPrs = blockers.filter((b) => b.source === "github").length;

  const upcomingTickets = metrics?.upcoming_tickets_count ?? 0;
  const upcomingPoints = metrics?.upcoming_story_points ?? 0;

  const pulseItems = [
    {
      label: i.dashboard.shippedThisWeek,
      value: i.dashboard.ticketsAndPrs(shippedTickets, shippedPrs),
      icon: CheckCircle,
    },
    {
      label: i.dashboard.inProgress,
      value: i.dashboard.ticketsAndPrs(inProgressTickets, inProgressPrs),
      icon: GitPullRequest,
    },
    {
      label: i.dashboard.blockedAtRisk,
      value: i.dashboard.ticketsAndPrs(blockedTickets, blockedPrs),
      icon: AlertTriangle,
    },
    {
      label: i.dashboard.upcomingNextSprint,
      value: upcomingTickets > 0
        ? i.dashboard.ticketsAndPoints(upcomingTickets, upcomingPoints)
        : i.dashboard.noDataYet,
      icon: Star,
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-1">
        <div className="flex items-center gap-2">
          <Zap className="size-4 text-primary" />
          <CardTitle className="text-sm">{i.dashboard.deliveryPulse}</CardTitle>
        </div>
        <CardDescription>
          {metrics?.synced_at
            ? i.dashboard.lastSynced(new Date(metrics.synced_at))
            : i.dashboard.noDataYet}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pulseItems.map((item) => (
          <div key={item.label} className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <item.icon className="size-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="text-sm font-semibold">{item.value}</p>
            </div>
          </div>
        ))}
        <Separator />
        <Button variant="default" size="sm" className="w-full">
          <FileText className="size-3.5" />
          {i.dashboard.generateWeeklyReport}
        </Button>
      </CardContent>
    </Card>
  );
}
