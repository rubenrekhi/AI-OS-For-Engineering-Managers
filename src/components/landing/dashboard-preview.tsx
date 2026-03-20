"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Cable,
  CheckCircle,
  ChevronUp,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileText,
  GitPullRequest,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserCircle,
  Users,
  Zap,
} from "lucide-react";

type Page = "dashboard" | "sevvy" | "reports";

function SidebarItem({
  icon: Icon,
  label,
  active,
  onClick,
  hasChevron,
}: {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick?: () => void;
  hasChevron?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-2 py-[3px] text-[9px] transition-colors ${
        active
          ? "bg-muted text-foreground"
          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
      } ${onClick ? "cursor-pointer" : "cursor-default"} ${onClick && !active ? "animate-[pulse-glow_3s_ease-in-out_infinite]" : ""}`}
    >
      <Icon className="size-[11px] shrink-0" />
      <span className="flex-1 text-left">{label}</span>
      {hasChevron && (
        <ChevronUp className="size-[9px] rotate-90 text-muted-foreground/50" />
      )}
    </button>
  );
}

function DashboardView() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <div>
          <div className="text-[11px] font-semibold">Dashboard</div>
          <div className="text-[8px] text-muted-foreground">
            Engineering · Week of Mar 16–20, 2026
          </div>
        </div>
        <button className="rounded border border-border px-2 py-[2px] text-[8px] text-muted-foreground">
          ↻ Sync now
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        <div className="grid grid-cols-4 gap-2">
          <div className="rounded border border-border p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[7px] text-muted-foreground">Tickets Completed</span>
              <span className="text-[7px] text-emerald-400">↗ +254%</span>
            </div>
            <div className="mt-0.5 text-[16px] font-bold leading-tight">46</div>
            <div className="text-[7px] text-muted-foreground">vs last week</div>
            <svg className="mt-1 h-[18px] w-full" viewBox="0 0 100 20" preserveAspectRatio="none">
              <polygon
                points="0,18 10,15 20,16 30,12 40,14 50,10 60,8 70,11 80,6 90,4 100,2 100,20 0,20"
                className="fill-emerald-400/15"
              />
              <polyline
                points="0,18 10,15 20,16 30,12 40,14 50,10 60,8 70,11 80,6 90,4 100,2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="text-emerald-400/60"
              />
            </svg>
          </div>
          <div className="rounded border border-border p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[7px] text-muted-foreground">PRs Merged</span>
              <span className="text-[7px] text-emerald-400">↗ +167%</span>
            </div>
            <div className="mt-0.5 text-[16px] font-bold leading-tight">48</div>
            <div className="text-[7px] text-muted-foreground">vs last week</div>
            <svg className="mt-1 h-[18px] w-full" viewBox="0 0 100 20" preserveAspectRatio="none">
              <polygon
                points="0,16 10,14 20,17 30,10 40,12 50,8 60,6 70,9 80,4 90,3 100,1 100,20 0,20"
                className="fill-emerald-400/15"
              />
              <polyline
                points="0,16 10,14 20,17 30,10 40,12 50,8 60,6 70,9 80,4 90,3 100,1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="text-emerald-400/60"
              />
            </svg>
          </div>
          <div className="rounded border border-border p-2.5">
            <div className="text-[7px] text-muted-foreground">Active Blockers</div>
            <div className="mt-0.5 text-[16px] font-bold leading-tight">4</div>
            <div className="mt-2 flex gap-[2px]">
              <div className="h-[6px] flex-[3] rounded-[1px] bg-red-500" />
              <div className="h-[6px] flex-[2] rounded-[1px] bg-orange-400" />
              <div className="h-[6px] flex-[1] rounded-[1px] bg-yellow-500" />
            </div>
          </div>
          <div className="rounded border border-border p-2.5">
            <div className="text-[7px] text-muted-foreground">Stale PRs &gt;48h</div>
            <div className="mt-0.5 text-[16px] font-bold leading-tight">1</div>
            <div className="mt-1.5 flex items-center gap-1.5 rounded bg-muted/50 px-1.5 py-1">
              <GitPullRequest className="size-[9px] text-orange-400" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[6px] font-medium">#34 Auth refresh</div>
                <div className="flex items-center gap-0.5 text-[5px] text-orange-400">
                  <Clock className="size-[6px]" /> 4d 16h waiting
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="min-w-0 flex-1 rounded border border-border">
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="size-[10px] text-muted-foreground" />
                <span className="text-[9px] font-semibold">Blockers & Attention Needed</span>
                <span className="rounded-full bg-muted px-1 text-[7px]">4</span>
              </div>
              <button className="rounded border border-border px-1.5 py-[1px] text-[7px] text-muted-foreground">
                View all
              </button>
            </div>
            {[
              { color: "bg-red-500", title: "#34: Auth token refresh awaiting review", desc: "This item has had no review activity for 2 days and is stale.", src: "GitHub", id: "#34", owner: "Jordan Kim", time: "4d 16h" },
              { color: "bg-orange-400", title: "ENG-142: Payment flow redesign blocked by ENG-138", desc: "Blocked by ENG-138, which must complete API schema migration before the new flow can be implemented.", src: "Linear", id: "ENG-142", owner: "", time: "2d 3h" },
              { color: "bg-red-500", title: "ENG-107: Notification service deployment blocked", desc: "Marked as blocked and has seen no activity in 1 day; no explicit blocker dependency is listed in the description.", src: "Linear", id: "ENG-107", owner: "Jordan Kim", time: "3d 3h" },
            ].map((b) => (
              <div key={b.title} className="flex items-start gap-2 border-t border-border px-2.5 py-2">
                <div className={`mt-[5px] size-[5px] shrink-0 rounded-full ${b.color}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-[8px] font-medium leading-tight">{b.title}</div>
                  <div className="mt-[2px] text-[7px] leading-tight text-muted-foreground">{b.desc}</div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="rounded bg-muted px-1 py-[1px] text-[6px] font-medium">{b.src}</span>
                    <span className="text-[6px] text-muted-foreground">{b.id}</span>
                    {b.owner && (
                      <>
                        <span className="text-[6px] text-muted-foreground">·</span>
                        <span className="text-[6px] text-muted-foreground">{b.owner}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 pt-0.5 text-[6px] text-muted-foreground">
                  <Clock className="size-[8px]" />
                  {b.time}
                  <ExternalLink className="size-[8px]" />
                </div>
              </div>
            ))}
          </div>

          <div className="flex w-[150px] shrink-0 flex-col rounded border border-border">
            <div className="border-b border-border px-2.5 py-1.5">
              <div className="flex items-center gap-1">
                <Sparkles className="size-[10px] text-primary" />
                <span className="text-[9px] font-semibold">Delivery Pulse</span>
              </div>
              <div className="text-[7px] text-muted-foreground">Last synced Mar 18, 12:45 AM</div>
            </div>
            <div className="flex-1 space-y-2 p-2.5">
              {[
                { icon: CheckCircle, bg: "text-emerald-400", label: "Shipped this week", val: "46 tickets · 48 PRs" },
                { icon: GitPullRequest, bg: "text-blue-400", label: "In progress", val: "10 tickets · 2 PRs" },
                { icon: AlertTriangle, bg: "text-red-400", label: "Blocked / at risk", val: "3 tickets · 1 PR" },
                { icon: Star, bg: "text-muted-foreground", label: "Upcoming (next sprint)", val: "No data synced yet" },
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-1.5">
                  <item.icon className={`mt-[1px] size-[10px] shrink-0 ${item.bg}`} />
                  <div>
                    <div className="text-[6px] text-muted-foreground">{item.label}</div>
                    <div className="text-[8px] font-semibold leading-tight">{item.val}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-2.5 pb-2">
              <button className="w-full rounded bg-primary/15 py-1 text-[8px] font-medium text-primary">
                ✨ Generate Now
              </button>
            </div>
          </div>
        </div>

        <div className="rounded border border-border">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <Users className="size-[10px] text-muted-foreground" />
              <span className="text-[9px] font-semibold">Team Activity</span>
              <span className="rounded-full bg-muted px-1 text-[7px]">3</span>
            </div>
            <div className="flex items-center gap-1 rounded border border-border px-1.5 py-[2px]">
              <Search className="size-[8px] text-muted-foreground" />
              <span className="text-[7px] text-muted-foreground">Search engineers...</span>
            </div>
          </div>
          <div className="flex items-center gap-1 border-t border-border px-2.5 py-1">
            {["All Members", "High Load 1", "Blocked 2", "Recently Active"].map((t, i) => (
              <span
                key={t}
                className={`rounded px-1.5 py-[1px] text-[7px] ${
                  i === 0 ? "bg-muted font-medium text-foreground" : "text-muted-foreground"
                }`}
              >
                {t}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_65px_55px_65px_45px] border-t border-border px-2.5 py-1 text-[7px] font-medium text-muted-foreground">
            <span>Engineer ↕</span>
            <span>Open Tickets ↕</span>
            <span>Open PRs ↕</span>
            <span>Last Activity</span>
            <span>Status</span>
          </div>
          {[
            { i: "AC", n: "Alex Chen", t: 3, p: 0 },
            { i: "MP", n: "Maya Patel", t: 2, p: 0 },
            { i: "JK", n: "Jordan Kim", t: 5, p: 2 },
          ].map((e) => (
            <div
              key={e.i}
              className="grid grid-cols-[1fr_65px_55px_65px_45px] items-center border-t border-border px-2.5 py-[5px] text-[7px]"
            >
              <div className="flex items-center gap-1.5">
                <div className="flex size-[14px] items-center justify-center rounded-full bg-muted text-[5px] font-bold">
                  {e.i}
                </div>
                <span className="truncate font-medium">{e.n}</span>
              </div>
              <span className="text-muted-foreground">{e.t}</span>
              <span className="text-muted-foreground">{e.p}</span>
              <div className="flex items-center gap-0.5 text-muted-foreground">
                <Clock className="size-[7px]" /> 1d ago
              </div>
              <div className="flex items-center gap-0.5 text-muted-foreground">
                <div className="size-[4px] rounded-full bg-muted-foreground/40" /> Idle
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-border px-2.5 py-1 text-[6px] text-muted-foreground">
            <span>3 engineers</span>
            <span>Rows per page 5 · Page 1 of 1</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SevvyView() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <div className="text-[11px] font-semibold">Sevvy</div>
        <button className="rounded border border-border px-2 py-[2px] text-[8px] text-muted-foreground">
          + New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="mx-auto w-full max-w-[380px] space-y-2">
          <div className="ml-auto max-w-[70%] rounded-lg rounded-br-sm bg-primary/15 px-2.5 py-1.5 text-[9px]">
            What&apos;s blocking the team this week?
          </div>
          <div className="max-w-[85%] space-y-1.5 rounded-lg rounded-bl-sm bg-muted px-2.5 py-2 text-[9px]">
            <p>I found <strong>3 active blockers</strong> across the team:</p>
            <div className="space-y-1">
              {[
                { tag: "Stale PR", c: "bg-red-500/10 text-red-400", t: "#34: Auth token refresh — no review in 4 days" },
                { tag: "Blocked", c: "bg-orange-400/10 text-orange-400", t: "ENG-142: Payment flow redesign blocked by ENG-138" },
                { tag: "Blocked", c: "bg-red-500/10 text-red-400", t: "ENG-107: Notification service deployment blocked" },
              ].map((b) => (
                <div key={b.t} className="flex items-start gap-1">
                  <span className={`mt-[1px] shrink-0 rounded px-1 py-[1px] text-[6px] font-semibold ${b.c}`}>{b.tag}</span>
                  <span className="text-[9px] leading-tight">{b.t}</span>
                </div>
              ))}
            </div>
            <p>Would you like me to draft a Slack message to the reviewers?</p>
          </div>

          <div className="ml-auto max-w-[70%] rounded-lg rounded-br-sm bg-primary/15 px-2.5 py-1.5 text-[9px]">
            Yes, draft a message for #engineering
          </div>
          <div className="max-w-[85%] space-y-1.5 rounded-lg rounded-bl-sm bg-muted px-2.5 py-2 text-[9px]">
            <p>Here&apos;s a draft for <strong>#engineering</strong>:</p>
            <div className="rounded border border-border bg-card/50 px-2 py-1.5 text-[8px] leading-relaxed text-muted-foreground italic">
              Hey team — a few items need attention this week:<br />
              • PR #34 (Auth token refresh) has been waiting on review for 4 days — @jordan can you take a look?<br />
              • ENG-142 is blocked by ENG-138 (payment flow redesign)<br />
              • ENG-107 (notification service) is marked blocked with no recent activity<br />
              Let me know if any of these need to be re-prioritized.
            </div>
            <p>Want me to send this now, or would you like to edit it first?</p>
          </div>

          <div className="ml-auto max-w-[70%] rounded-lg rounded-br-sm bg-primary/15 px-2.5 py-1.5 text-[9px]">
            Who has the most open PRs right now?
          </div>
          <div className="max-w-[85%] space-y-1.5 rounded-lg rounded-bl-sm bg-muted px-2.5 py-2 text-[9px]">
            <p><strong>Jordan Kim</strong> has the most with <strong>2 open PRs</strong>.</p>
            <div className="rounded border border-border bg-card p-1.5">
              <div className="flex items-center gap-1.5">
                <div className="flex size-[14px] items-center justify-center rounded-full bg-muted text-[5px] font-bold">JK</div>
                <div>
                  <div className="text-[8px] font-medium">Jordan Kim</div>
                  <div className="text-[6px] text-muted-foreground">5 open tickets · 2 open PRs · Last active 1d ago</div>
                </div>
              </div>
            </div>
          </div>

          <div className="ml-auto max-w-[70%] rounded-lg rounded-br-sm bg-primary/15 px-2.5 py-1.5 text-[9px]">
            How did the team do compared to last week?
          </div>
          <div className="max-w-[85%] space-y-1.5 rounded-lg rounded-bl-sm bg-muted px-2.5 py-2 text-[9px]">
            <p>Strong week overall — here&apos;s a quick comparison:</p>
            <div className="space-y-0.5 text-[8px]">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Tickets completed</span>
                <span className="font-medium">46 <span className="text-emerald-400">↑ +254%</span></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">PRs merged</span>
                <span className="font-medium">48 <span className="text-emerald-400">↑ +167%</span></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Avg cycle time</span>
                <span className="font-medium">1.8d <span className="text-emerald-400">↓ -22%</span></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Active blockers</span>
                <span className="font-medium">4 <span className="text-red-400">↑ +2</span></span>
              </div>
            </div>
            <p>Shipping velocity is way up, but the blocker count increased. Want me to dig into the new blockers?</p>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-border px-3 py-2">
        <div className="flex items-center gap-2 rounded border border-border bg-muted/30 px-2 py-1.5">
          <input
            type="text"
            placeholder="Ask Sevvy anything about your team..."
            className="flex-1 bg-transparent text-[9px] text-muted-foreground outline-none placeholder:text-muted-foreground/40"
            readOnly
          />
          <div className="flex size-[16px] items-center justify-center rounded bg-primary text-primary-foreground">
            <Send className="size-[8px]" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ReportsView() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <div>
          <div className="text-[11px] font-semibold">Weekly Reports</div>
          <div className="text-[8px] text-muted-foreground">
            Week of Mar 10–Mar 14, 2026
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button className="flex items-center gap-0.5 rounded border border-border px-1.5 py-[2px] text-[7px] text-muted-foreground">
            <Copy className="size-[8px]" /> Copy
          </button>
          <button className="flex items-center gap-0.5 rounded border border-border px-1.5 py-[2px] text-[7px] text-muted-foreground">
            <Download className="size-[8px]" /> Export
          </button>
          <button className="flex items-center gap-0.5 rounded bg-primary px-1.5 py-[2px] text-[7px] text-primary-foreground">
            <Send className="size-[8px]" /> Send to Slack
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        <div className="flex items-center gap-2 text-[7px] text-muted-foreground">
          <span className="flex items-center gap-0.5"><Clock className="size-[8px]" /> Mar 14, 5:00 PM</span>
          <span className="text-border">|</span>
          <span className="flex items-center gap-0.5"><Zap className="size-[8px]" /> 12.4s</span>
          <span className="text-border">|</span>
          <span className="flex items-center gap-0.5"><Loader2 className="size-[8px]" /> claude-sonnet-4-6</span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[
            { icon: CheckCircle, color: "text-emerald-400", label: "Shipped", val: "24" },
            { icon: AlertTriangle, color: "text-red-400", label: "Blocked", val: "3" },
            { icon: Star, color: "text-amber-400", label: "Risks", val: "2" },
            { icon: Zap, color: "text-primary", label: "Priorities", val: "4" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-1.5 rounded border border-border p-2">
              <s.icon className={`size-[10px] shrink-0 ${s.color}`} />
              <div>
                <div className="text-[12px] font-bold leading-none">{s.val}</div>
                <div className="text-[6px] text-muted-foreground">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded border border-border">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <div className="flex size-[14px] items-center justify-center rounded bg-primary/10">
                <CheckCircle className="size-[8px] text-emerald-400" />
              </div>
              <span className="text-[9px] font-semibold">What Shipped</span>
              <span className="rounded-full border border-border px-1 text-[7px] text-muted-foreground">24</span>
            </div>
            <ChevronUp className="size-[9px] rotate-180 text-muted-foreground" />
          </div>
          {[
            { type: "Linear", title: "ENG-215: User onboarding flow redesign", owner: "Alex C." },
            { type: "GitHub", title: "#72: Add rate limiting to public API", owner: "Maya P." },
            { type: "Linear", title: "ENG-198: Search indexing pipeline optimization", owner: "Jordan K." },
            { type: "GitHub", title: "#68: Fix timezone handling in scheduler", owner: "Maya P." },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-1.5 border-t border-border px-2.5 py-[5px]">
              <span className={`shrink-0 rounded px-1 py-[1px] text-[6px] font-medium ${item.type === "Linear" ? "bg-blue-500/10 text-blue-400" : "bg-muted text-muted-foreground"}`}>
                {item.type}
              </span>
              <span className="min-w-0 flex-1 truncate text-[8px]">{item.title}</span>
              <span className="shrink-0 text-[6px] text-muted-foreground">{item.owner}</span>
              <ExternalLink className="size-[7px] shrink-0 text-muted-foreground" />
            </div>
          ))}
        </div>

        <div className="rounded border border-border">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <div className="flex size-[14px] items-center justify-center rounded bg-primary/10">
                <AlertTriangle className="size-[8px] text-red-400" />
              </div>
              <span className="text-[9px] font-semibold">What&apos;s Blocked</span>
              <span className="rounded-full border border-border px-1 text-[7px] text-muted-foreground">3</span>
            </div>
            <ChevronUp className="size-[9px] rotate-180 text-muted-foreground" />
          </div>
          {[
            { sev: "high", title: "#34: Auth token refresh awaiting review", owner: "Jordan K.", reason: "No review activity for 4 days", hours: "112h" },
            { sev: "medium", title: "ENG-142: Payment flow redesign", owner: "", reason: "Blocked by ENG-138", hours: "51h" },
            { sev: "high", title: "ENG-107: Notification service deployment", owner: "Jordan K.", reason: "Marked blocked, no activity in 1 day", hours: "75h" },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-1.5 border-t border-border px-2.5 py-[5px]">
              <span className={`mt-[1px] shrink-0 rounded px-1 py-[1px] text-[6px] font-semibold ${item.sev === "high" ? "bg-red-500/15 text-red-400 border border-red-500/20" : "bg-orange-400/15 text-orange-400 border border-orange-400/20"}`}>
                {item.sev}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[8px] font-medium leading-tight">{item.title}</div>
                <div className="text-[6px] text-muted-foreground">{item.reason}</div>
                {item.owner && <div className="text-[6px] text-muted-foreground">{item.owner}</div>}
                <div className="text-[5px] text-muted-foreground/60">Stale for {item.hours}</div>
              </div>
              <ExternalLink className="mt-0.5 size-[7px] shrink-0 text-muted-foreground" />
            </div>
          ))}
        </div>

        <div className="rounded border border-border">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <div className="flex size-[14px] items-center justify-center rounded bg-primary/10">
                <AlertTriangle className="size-[8px] text-amber-400" />
              </div>
              <span className="text-[9px] font-semibold">Key Risks</span>
              <span className="rounded-full border border-border px-1 text-[7px] text-muted-foreground">2</span>
            </div>
            <ChevronUp className="size-[9px] text-muted-foreground" />
          </div>
        </div>

        <div className="rounded border border-border">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <div className="flex size-[14px] items-center justify-center rounded bg-primary/10">
                <Zap className="size-[8px] text-primary" />
              </div>
              <span className="text-[9px] font-semibold">Next Priorities</span>
              <span className="rounded-full border border-border px-1 text-[7px] text-muted-foreground">4</span>
            </div>
            <ChevronUp className="size-[9px] text-muted-foreground" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardPreview() {
  const [activePage, setActivePage] = useState<Page>("dashboard");

  return (
    <div className="relative mx-auto flex aspect-video max-h-[600px] overflow-hidden rounded-xl border border-border bg-[hsl(0_0%_8%)] text-foreground shadow-2xl shadow-primary/5">
      <div className="pointer-events-none absolute inset-0 z-10 rounded-xl bg-gradient-to-t from-black/80 via-black/20 via-40% to-transparent" />
      <div className="flex w-[130px] shrink-0 flex-col border-r border-border">
        <div className="flex items-center gap-1.5 px-2.5 py-2.5">
          <img src="/logo-white.svg" alt="Sevino" className="h-[18px]" />
          <span className="text-[9px] font-bold tracking-widest uppercase">Sevino</span>
        </div>

        <div className="flex-1 space-y-[2px] overflow-y-auto px-1.5 pt-1">
          <p className="px-2 pb-[2px] text-[7px] font-semibold tracking-wider text-muted-foreground/70 uppercase">Home</p>
          <SidebarItem icon={LayoutDashboard} label="Dashboard" active={activePage === "dashboard"} onClick={() => setActivePage("dashboard")} />

          <p className="mt-2 px-2 pb-[2px] pt-1.5 text-[7px] font-semibold tracking-wider text-muted-foreground/70 uppercase">Agents & Workflows</p>
          <SidebarItem icon={MessageSquare} label="Sevvy" active={activePage === "sevvy"} onClick={() => setActivePage("sevvy")} hasChevron />
          <SidebarItem icon={FileText} label="Weekly Reports" active={activePage === "reports"} onClick={() => setActivePage("reports")} />

          <p className="mt-2 px-2 pb-[2px] pt-1.5 text-[7px] font-semibold tracking-wider text-muted-foreground/70 uppercase">Settings</p>
          <SidebarItem icon={SlidersHorizontal} label="Preferences" />
          <SidebarItem icon={UserCircle} label="Profile" />
          <SidebarItem icon={Cable} label="Connected Accounts" />
          <SidebarItem icon={Database} label="Data Scope" />
        </div>

        <div className="space-y-[2px] border-t border-border px-1.5 py-1.5">
          <SidebarItem icon={HelpCircle} label="Get Help" />
          <SidebarItem icon={Search} label="Search" />
        </div>

        <div className="border-t border-border px-2.5 py-2">
          <div className="flex items-center gap-1.5">
            <div className="flex size-[16px] items-center justify-center rounded-full bg-primary/20 text-[6px] font-bold text-primary">SA</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[8px] font-medium">Sevino Admin</div>
              <div className="truncate text-[6px] text-muted-foreground">admin@sevino.ai</div>
            </div>
            <ChevronUp className="size-[9px] text-muted-foreground" />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {activePage === "dashboard" && <DashboardView />}
        {activePage === "sevvy" && <SevvyView />}
        {activePage === "reports" && <ReportsView />}
      </div>
    </div>
  );
}
