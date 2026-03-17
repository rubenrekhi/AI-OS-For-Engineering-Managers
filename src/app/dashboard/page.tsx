import { DashboardHeader } from "@/components/dashboard-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { BlockersList } from "@/components/dashboard/blockers-list";
import { DeliveryPulse } from "@/components/dashboard/delivery-pulse";
import { TeamActivity } from "@/components/dashboard/team-activity";
import { SyncButton } from "@/components/dashboard/sync-button";
import { t } from "@/lib/i18n";
import { getDashboardMetrics } from "@/repositories/metrics";
import { enrichMetrics, enrichTeamActivity } from "@/services/dashboard";
import { getBlockedItems, type BlockedItemWithStaleness } from "@/repositories/blockers";
import { getTeamConfig } from "@/repositories/team";
import { getTeamActivity } from "@/repositories/activity";
import { getAllActiveWork } from "@/repositories/active-work";
import { getDailyActivityForWeek } from "@/repositories/engineerDailyActivity";
import { getWeekBounds, toUTCDateString } from "@/utils/dates";
import type { ActiveWorkItem, DashboardMetrics, EngineerDailyActivity, TeamActivity as TeamActivityType } from "@/types/database";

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
  let activeWork: ActiveWorkItem[] = [];
  let weekActivity: EngineerDailyActivity[] = [];
  let subtitle = getCurrentWeekRange();
  let teamName = "Team";

  try {
    const mondayStr = toUTCDateString(getWeekBounds(new Date()).start);
    const [rawMetrics, b, config, a, aw, wa] = await Promise.all([
      getDashboardMetrics(),
      getBlockedItems(),
      getTeamConfig(),
      getTeamActivity(),
      getAllActiveWork(),
      getDailyActivityForWeek(mondayStr).catch(() => []),
    ]);

    metrics = enrichMetrics(rawMetrics);
    blockers = b;
    activity = a;
    activeWork = aw;
    weekActivity = wa;
    teamName = config.linear_team_name ?? "Team";
    subtitle = i.dashboard.subtitle(teamName, getCurrentWeekRange());
    const stalePrs = blockers.filter((item) => item.source === "github");
    const stalePrCount = stalePrs.length;

    const ownerMap = new Map<string, number>();
    for (const pr of stalePrs) {
      const name = pr.owner_name ?? "Unknown";
      ownerMap.set(name, (ownerMap.get(name) ?? 0) + 1);
    }
    const stalePrOwners = Array.from(ownerMap, ([name, count]) => ({ name, count }));

    const blockerCounts = { high: 0, medium: 0, low: 0 };
    for (const b of blockers) {
      if (b.stale_hours !== null && b.stale_hours >= 72) blockerCounts.high++;
      else if (b.stale_hours !== null && b.stale_hours >= 24) blockerCounts.medium++;
      else blockerCounts.low++;
    }

    stats = [
      {
        label: i.dashboard.ticketsCompleted,
        value: String(metrics.tickets_completed_this_week),
        trend: metrics.tickets_percentage_change ?? 0,
        trendLabel: metrics.tickets_percentage_change !== null ? i.dashboard.vsLastWeek : i.dashboard.noChange,
        weeklyData: [
          { label: "Last Week", value: metrics.tickets_completed_last_week },
          { label: "This Week", value: metrics.tickets_completed_this_week },
        ],
      },
      {
        label: i.dashboard.prsMerged,
        value: String(metrics.prs_merged_this_week),
        trend: metrics.prs_percentage_change ?? 0,
        trendLabel: metrics.prs_percentage_change !== null ? i.dashboard.vsLastWeek : i.dashboard.noChange,
        weeklyData: [
          { label: "Last Week", value: metrics.prs_merged_last_week },
          { label: "This Week", value: metrics.prs_merged_this_week },
        ],
      },
      {
        label: i.dashboard.activeBlockers,
        value: String(metrics.blocked_count),
        trend: 0,
        blockerCounts,
      },
      {
        label: i.dashboard.stalePrs(config.stale_pr_hours),
        value: String(stalePrCount),
        trend: 0,
        stalePrOwners,
      },
    ];
  } catch {
    stats = [
      { label: i.dashboard.ticketsCompleted, value: "—", trend: 0 },
      { label: i.dashboard.prsMerged, value: "—", trend: 0 },
      { label: i.dashboard.activeBlockers, value: "—", trend: 0 },
      { label: i.dashboard.stalePrs(48), value: "—", trend: 0 },
    ];
  }

  return (
    <div className="flex flex-1 flex-col">
      <DashboardHeader
        title={i.nav.dashboard}
        subtitle={subtitle}
        actions={<SyncButton />}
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
            blockers={blockers}
            teamName={teamName}
            activeWork={activeWork}
            weekActivity={weekActivity}
          />
        </div>
      </div>
    </div>
  );
}
