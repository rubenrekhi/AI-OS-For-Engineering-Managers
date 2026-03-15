import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string;
  trend: number;
  trendLabel: string;
}

export function StatCard({
  label,
  value,
  trend,
  trendLabel,
}: StatCardProps) {
  const isUp = trend > 0;
  const isFlat = trend === 0;

  return (
    <Card>
      <CardContent className="px-5 py-4">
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
        <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{trendLabel}</p>
      </CardContent>
    </Card>
  );
}
