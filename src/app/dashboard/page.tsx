import { RefreshCw } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { BlockersList } from "@/components/dashboard/blockers-list";
import { DeliveryPulse } from "@/components/dashboard/delivery-pulse";
import { TeamActivity } from "@/components/dashboard/team-activity";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { getDashboardMetrics } from "@/repositories/metrics";
import { enrichMetrics, enrichTeamActivity } from "@/services/dashboard";
import { getBlockedItems, type BlockedItemWithStaleness } from "@/repositories/blockers";
import { getTeamConfig } from "@/repositories/team";
import { getTeamActivity } from "@/repositories/activity";
import type { DashboardMetrics, TeamActivity as TeamActivityType } from "@/types/database";

const i = t();

type EnrichedMetrics = DashboardMetrics & {
  prs_percentage_change: number | null;
  tickets_percentage_change: number | null;
};

function getCurrentWeekRange(): string {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);

  const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  if (monday.getMonth() === friday.getMonth()) {
    return `Week of ${fmt(monday)}–${friday.getDate()}, ${friday.getFullYear()}`;
  }
  return `Week of ${fmt(monday)}–${fmt(friday)}, ${friday.getFullYear()}`;
}

export default async function DashboardPage() {
  let stats;
  let metrics: EnrichedMetrics | null = null;
  let blockers: BlockedItemWithStaleness[] = [];
  let activity: TeamActivityType[] = [];
  let subtitle = getCurrentWeekRange();

  try {
    const [rawMetrics, b, config, a] = await Promise.all([
      getDashboardMetrics(),
      getBlockedItems(),
      getTeamConfig(),
      getTeamActivity(),
    ]);

    metrics = enrichMetrics(rawMetrics);
    blockers = b;
    activity = a;
    subtitle = i.dashboard.subtitle(config.linear_team_name ?? "Team", getCurrentWeekRange());
    const stalePrCount = blockers.filter((item) => item.source === "github").length;

    stats = [
      {
        label: i.dashboard.ticketsCompleted,
        value: String(metrics.tickets_completed_this_week),
        trend: metrics.tickets_percentage_change ?? 0,
        trendLabel: metrics.tickets_percentage_change !== null ? i.dashboard.vsLastWeek : i.dashboard.noChange,
      },
      {
        label: i.dashboard.prsMerged,
        value: String(metrics.prs_merged_this_week),
        trend: metrics.prs_percentage_change ?? 0,
        trendLabel: metrics.prs_percentage_change !== null ? i.dashboard.vsLastWeek : i.dashboard.noChange,
      },
      {
        label: i.dashboard.activeBlockers,
        value: String(metrics.blocked_count),
        trend: 0,
        trendLabel: i.dashboard.noChange,
      },
      {
        label: i.dashboard.stalePrs(config.stale_pr_hours),
        value: String(stalePrCount),
        trend: 0,
        trendLabel: i.dashboard.noChange,
      },
    ];
  } catch {
    stats = [
      { label: i.dashboard.ticketsCompleted, value: "—", trend: 0, trendLabel: i.dashboard.noChange },
      { label: i.dashboard.prsMerged, value: "—", trend: 0, trendLabel: i.dashboard.noChange },
      { label: i.dashboard.activeBlockers, value: "—", trend: 0, trendLabel: i.dashboard.noChange },
      { label: i.dashboard.stalePrs(48), value: "—", trend: 0, trendLabel: i.dashboard.noChange },
    ];
  }

  return (
    <div className="flex flex-1 flex-col">
      <DashboardHeader
        title={i.nav.dashboard}
        subtitle={subtitle}
        actions={
          <Button variant="default" size="sm">
            <RefreshCw className="size-3.5" />
            {i.dashboard.syncNow}
          </Button>
        }
      />
      <div className="p-6">
        <div className="grid grid-cols-4 gap-4">
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-[1fr_340px] gap-4">
          <BlockersList blockers={blockers} />
          <DeliveryPulse metrics={metrics} blockers={blockers} activity={activity} />
        </div>
        <div className="mt-4">
          <TeamActivity
            members={enrichTeamActivity(activity)}
            blockedEngineerIds={[...new Set(blockers.filter((b) => b.engineer_id).map((b) => b.engineer_id!))]}
          />
        </div>
      </div>
    </div>
  );
}
