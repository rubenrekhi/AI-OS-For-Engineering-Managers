"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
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

function formatLastGenerated(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  const time = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (isToday) return `Today at ${time}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return `Yesterday at ${time}`;

  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${time}`;
}

interface ReportActionsProps {
  lastGeneratedAt: string | null;
}

export function ReportActions({ lastGeneratedAt }: ReportActionsProps) {
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [day, setDay] = useState("Friday");
  const [channel, setChannel] = useState(["slack"]);

  return (
    <>
      <div className="flex items-center gap-3">
        {lastGeneratedAt && (
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground">
              {i.summary.lastGenerated}
            </span>
            <span className="whitespace-nowrap text-xs text-muted-foreground">
              {formatLastGenerated(lastGeneratedAt)}
            </span>
          </div>
        )}
        <GenerateButton />
        <Button variant="outline" size="sm" onClick={() => setScheduleOpen(true)}>
          <Calendar className="size-3.5" />
          {i.summary.deliverySchedule}
        </Button>
      </div>

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="size-4 text-primary" />
              {i.summary.deliverySchedule}
            </DialogTitle>
            <DialogDescription>
              {i.summary.deliveryScheduleDescription}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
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
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
}
