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

const i = t();

const pulseItems = [
  {
    label: i.dashboard.shippedThisWeek,
    value: "24 tickets · 17 PRs",
    icon: CheckCircle,
  },
  {
    label: i.dashboard.inProgress,
    value: "18 tickets · 8 PRs",
    icon: GitPullRequest,
  },
  {
    label: i.dashboard.blockedAtRisk,
    value: "4 tickets · 3 PRs",
    icon: AlertTriangle,
  },
  {
    label: i.dashboard.upcomingNextSprint,
    value: "31 tickets planned",
    icon: Star,
  },
];

export function DeliveryPulse() {
  return (
    <Card>
      <CardHeader className="pb-1">
        <div className="flex items-center gap-2">
          <Zap className="size-4 text-primary" />
          <CardTitle className="text-sm">{i.dashboard.deliveryPulse}</CardTitle>
        </div>
        <CardDescription>{i.dashboard.deliveryPulseWeek}</CardDescription>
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
