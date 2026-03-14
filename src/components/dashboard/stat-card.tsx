"use client";

import { TrendingUp, TrendingDown } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string;
  trend: number;
  trendLabel: string;
  history: number[];
}

export function StatCard({
  label,
  value,
  trend,
  trendLabel,
  history,
}: StatCardProps) {
  const isUp = trend > 0;
  const isFlat = trend === 0;

  const gradientId = label.replace(/[^a-zA-Z0-9]/g, "-");
  const chartData = history.map((v, i) => ({ week: i, value: v }));

  return (
    <Card>
      <CardContent className="px-5 pt-2 pb-0">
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
      <div className="h-16 px-2 pb-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="value"
              stroke="var(--primary)"
              strokeWidth={1.5}
              fill={`url(#grad-${gradientId})`}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
