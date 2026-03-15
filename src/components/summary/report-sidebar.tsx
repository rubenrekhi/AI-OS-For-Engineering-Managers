"use client";

import { useState } from "react";
import { Calendar, Clock, History } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { GenerateButton } from "./generate-button";
import { t } from "@/lib/i18n";

const i = t();

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const reportHistory = [
  { label: "Week of Mar 7", id: "rpt-002" },
  { label: "Week of Feb 28", id: "rpt-003" },
  { label: "Week of Feb 21", id: "rpt-004" },
  { label: "Week of Feb 14", id: "rpt-005" },
];

export function ReportSidebar() {
  const [day, setDay] = useState("Friday");
  const [channel, setChannel] = useState(["slack"]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-primary" />
            <CardTitle className="text-sm">
              {i.summary.deliverySchedule}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold tracking-wider text-muted-foreground">
              {i.summary.dayOfWeek}
            </label>
            <Select value={day} onValueChange={(v) => { if (v) setDay(v); }}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {days.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold tracking-wider text-muted-foreground">
              {i.summary.time}
            </label>
            <Input type="time" defaultValue="09:00" />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold tracking-wider text-muted-foreground">
              {i.summary.deliveryChannel}
            </label>
            <ToggleGroup
              value={channel}
              onValueChange={(v) => {
                if (v.length > 0) setChannel([v[v.length - 1]]);
              }}
              className="w-full"
            >
              <ToggleGroupItem value="slack" className="flex-1">
                {i.summary.slackDm}
              </ToggleGroupItem>
              <ToggleGroupItem value="email" className="flex-1">
                {i.summary.email}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <Button variant="default" size="sm" className="w-full">
            {i.summary.saveSchedule}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-primary" />
            <CardTitle className="text-sm">{i.summary.onDemand}</CardTitle>
          </div>
          <CardDescription className="text-xs">
            {i.summary.onDemandDescription}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <GenerateButton />
          <Separator />
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-muted-foreground">
              {i.summary.lastGenerated}
            </p>
            <p className="mt-0.5 text-sm">Today at 9:02 AM</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <History className="size-4 text-primary" />
            <CardTitle className="text-sm">
              {i.summary.reportHistory}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {reportHistory.map((entry, idx) => (
            <div
              key={entry.id}
              className={`flex items-center justify-between px-5 py-2.5 ${idx < reportHistory.length - 1 ? "border-b" : ""}`}
            >
              <span className="text-sm text-muted-foreground">
                {entry.label}
              </span>
              <Button variant="link" size="sm" className="h-auto p-0 text-xs">
                {i.summary.view}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
