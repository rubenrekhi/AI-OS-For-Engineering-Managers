"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const sections = [
  {
    title: "What Shipped",
    count: 24,
    color: "text-emerald-400",
    items: [
      { tag: "Linear", tagColor: "bg-blue-500/10 text-blue-400", text: "ENG-215: User onboarding flow redesign", owner: "Alex C." },
      { tag: "GitHub", tagColor: "bg-muted text-muted-foreground", text: "#72: Add rate limiting to public API", owner: "Maya P." },
      { tag: "Linear", tagColor: "bg-blue-500/10 text-blue-400", text: "ENG-198: Search indexing pipeline optimization", owner: "Jordan K." },
      { tag: "GitHub", tagColor: "bg-muted text-muted-foreground", text: "#68: Fix timezone handling in scheduler", owner: "Maya P." },
      { tag: "Linear", tagColor: "bg-blue-500/10 text-blue-400", text: "ENG-183: Workspace permissions refactor", owner: "Alex C." },
    ],
  },
  {
    title: "What's Blocked",
    count: 3,
    color: "text-red-400",
    items: [
      { tag: "High", tagColor: "bg-red-500/15 text-red-400", text: "#34: Auth token refresh awaiting review — no review in 4 days", owner: "Jordan K." },
      { tag: "High", tagColor: "bg-red-500/15 text-red-400", text: "ENG-107: Notification service deployment blocked", owner: "Jordan K." },
      { tag: "Medium", tagColor: "bg-orange-400/15 text-orange-400", text: "ENG-142: Payment flow redesign blocked by ENG-138", owner: "" },
    ],
  },
  {
    title: "Key Risks",
    count: 2,
    color: "text-amber-400",
    items: [
      { tag: "High", tagColor: "bg-red-500/15 text-red-400", text: "Blocker count increased week-over-week — 2 new blockers with no assignee", owner: "" },
      { tag: "Medium", tagColor: "bg-orange-400/15 text-orange-400", text: "Jordan has 5 open tickets and 2 open PRs — potential overload risk", owner: "" },
    ],
  },
  {
    title: "Next Priorities",
    count: 4,
    color: "text-primary",
    items: [
      { tag: "1", tagColor: "bg-primary/15 text-primary", text: "Unblock ENG-142 by completing ENG-138 API migration", owner: "" },
      { tag: "2", tagColor: "bg-primary/15 text-primary", text: "Review and merge PR #34 to clear stale PR backlog", owner: "" },
      { tag: "3", tagColor: "bg-primary/15 text-primary", text: "Investigate ENG-107 notification service failure", owner: "" },
      { tag: "4", tagColor: "bg-primary/15 text-primary", text: "Rebalance Jordan's workload — reassign 1-2 tickets", owner: "" },
    ],
  },
];

export function ReportPreview() {
  const [openSection, setOpenSection] = useState<string | null>("What Shipped");

  return (
    <div className="overflow-hidden rounded-xl border border-border/50 bg-muted/10">
      <div className="p-1">
        <div className="overflow-hidden rounded-lg border border-border/30 bg-[hsl(0_0%_8%)]">
          <div className="flex items-center gap-4 border-b border-border/50 px-5 py-3">
            <span className="text-sm font-semibold">Week of Mar 10–14, 2026</span>
            <span className="text-xs text-muted-foreground">
              Generated Mar 14 at 5:00 PM · 12.4s · claude-sonnet-4-6
            </span>
          </div>
          <div className="grid grid-cols-4 gap-3 p-5">
            {[
              { label: "Shipped", value: "24", color: "text-emerald-400" },
              { label: "Blocked", value: "3", color: "text-red-400" },
              { label: "Risks", value: "2", color: "text-amber-400" },
              { label: "Priorities", value: "4", color: "text-primary" },
            ].map((s) => (
              <div key={s.label} className="rounded-lg border border-border/50 px-4 py-3">
                <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>
          <div className="space-y-2 px-5 pb-5">
            {sections.map((section) => {
              const isOpen = openSection === section.title;
              return (
                <div key={section.title} className="overflow-hidden rounded-lg border border-border/50">
                  <button
                    onClick={() => setOpenSection(isOpen ? null : section.title)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 transition-colors hover:bg-muted/30"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold ${section.color}`}>
                        {section.title}
                      </span>
                      <span className="rounded-full border border-border px-1.5 text-[10px] text-muted-foreground">
                        {section.count}
                      </span>
                    </div>
                    <ChevronDown
                      className={`size-3.5 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border/50">
                      {section.items.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-3 px-4 py-2 ${idx < section.items.length - 1 ? "border-b border-border/30" : ""}`}
                        >
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${item.tagColor}`}>
                            {item.tag}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs">{item.text}</span>
                          {item.owner && (
                            <span className="shrink-0 text-[10px] text-muted-foreground">{item.owner}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
