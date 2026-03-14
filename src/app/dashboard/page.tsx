import { RefreshCw } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { BlockersList } from "@/components/dashboard/blockers-list";
import { DeliveryPulse } from "@/components/dashboard/delivery-pulse";
import { TeamActivity } from "@/components/dashboard/team-activity";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

const stats = [
  {
    label: i.dashboard.ticketsCompleted,
    value: "24",
    trend: 14,
    trendLabel: i.dashboard.vsLastWeek,
    history: [8, 14, 11, 18, 13, 22, 17, 24],
  },
  {
    label: i.dashboard.prsMerged,
    value: "17",
    trend: -8,
    trendLabel: i.dashboard.vsLastWeek,
    history: [28, 24, 30, 21, 26, 19, 22, 17],
  },
  {
    label: i.dashboard.activeBlockers,
    value: "4",
    trend: 25,
    trendLabel: i.dashboard.vsLastWeek,
    history: [2, 1, 3, 4],
  },
  {
    label: i.dashboard.stalePrs,
    value: "3",
    trend: 0,
    trendLabel: i.dashboard.noChange,
    history: [3, 4, 3, 3],
  },
];

export default function DashboardPage() {
  return (
    <div className="flex flex-1 flex-col">
      <DashboardHeader
        title={i.nav.dashboard}
        subtitle={i.dashboard.subtitle}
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
          <BlockersList />
          <DeliveryPulse />
        </div>
        <div className="mt-4">
          <TeamActivity />
        </div>
      </div>
    </div>
  );
}
