import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { MiniAreaChart, type WeeklyChartData } from "./mini-area-chart";
import { BlockerSeverityBar, type BlockerSeverityCounts } from "./blocker-severity-bar";
import { OwnerDots, type OwnerDot } from "./owner-dots";

interface StatCardProps {
  label: string;
  value: string;
  trend: number;
  trendLabel?: string;
  weeklyData?: WeeklyChartData[];
  blockerCounts?: BlockerSeverityCounts;
  stalePrOwners?: OwnerDot[];
}

export function StatCard({
  label,
  value,
  trend,
  trendLabel,
  weeklyData,
  blockerCounts,
  stalePrOwners,
}: StatCardProps) {
  const isUp = trend > 0;
  const isFlat = trend === 0;

  return (
    <Card>
      <CardContent className="px-5 py-2">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{label}</p>
          {!isFlat && (
            <span
              className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${
                isUp
                  ? "text-emerald-500"
                  : "text-red-500"
              }`}
            >
              {isUp ? (
                <TrendingUp className="size-3" />
              ) : (
                <TrendingDown className="size-3" />
              )}
              {isUp ? "+" : ""}
              {trend}%
            </span>
          )}
        </div>
        <div className="mt-2 flex items-start justify-between">
          <div>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
            {trendLabel && <p className="mt-1 text-sm text-muted-foreground">{trendLabel}</p>}
          </div>
          {weeklyData && <MiniAreaChart data={weeklyData} />}
          {blockerCounts && <BlockerSeverityBar counts={blockerCounts} />}
          {stalePrOwners && <OwnerDots owners={stalePrOwners} />}
        </div>
      </CardContent>
    </Card>
  );
}
