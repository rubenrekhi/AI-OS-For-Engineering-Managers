import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { ReportPreview } from "@/components/landing/report-preview";
import { SevvyPreview } from "@/components/landing/sevvy-preview";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="animate-fade-in-up sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo-white.svg" alt="Sevino" className="h-7" />
            <span className="text-base font-semibold tracking-tight">
              Sevino
            </span>
          </Link>

          <div className="hidden items-center gap-8 md:flex">
            {["Features", "Process", "Contact"].map(
              (item) => (
                <Link
                  key={item}
                  href={`#${item.toLowerCase()}`}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {item}
                </Link>
              )
            )}
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground md:inline"
            >
              Log in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-lg bg-foreground px-4 py-1.5 text-sm font-medium text-background transition-colors hover:bg-foreground/90"
            >
              Sign up
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative pb-64 md:pb-80">
        <div className="absolute inset-0 bg-gradient-to-b from-black to-[hsl(0_0%_14%)]" />
        <div className="relative mx-auto max-w-6xl px-6 pt-24 md:pt-36">
          <div className="animate-fade-in-up max-w-3xl" style={{ animationDelay: "0.1s" }}>
            <p className="text-sm text-muted-foreground">
              Purpose-built for engineering managers. Designed for real teams.
            </p>
            <h1 className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight md:text-6xl lg:text-[68px]">
              The intelligence layer for engineering leaders
            </h1>
          </div>

          <div className="animate-fade-in-up mt-8 flex items-center gap-6" style={{ animationDelay: "0.25s" }}>
            <Link
              href="/dashboard"
              className="group inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Start for free
              <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="#features"
              className="group inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              See features
              <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="animate-fade-in-up relative mt-20" style={{ animationDelay: "0.45s" }}>
            <DashboardPreview />
            <div className="pointer-events-none absolute -bottom-10 inset-x-[3%] h-10 rounded-[50%] bg-white/[0.07] blur-2xl" />
            <div className="pointer-events-none absolute -bottom-5 inset-x-[8%] h-5 rounded-[50%] bg-white/[0.1] blur-xl" />
          </div>
        </div>
      </section>

      <section className="border-y border-border/50 py-12">
        <div className="mx-auto max-w-6xl px-6">
          <p className="mb-8 text-center text-xs font-medium tracking-widest text-muted-foreground/40 uppercase">
            Built by engineers at
          </p>
          <div className="flex items-center justify-center gap-16">
            <div className="flex items-center gap-2.5">
              <img src="/logos/robinhood.svg" alt="Robinhood" className="h-10" />
              <span className="text-2xl font-semibold text-foreground/70">Robinhood</span>
            </div>
            <div className="flex items-center gap-3">
              <img src="/logos/shopify.svg" alt="Shopify" className="h-10" />
              <span className="text-2xl font-semibold text-foreground/70">Shopify</span>
            </div>
            <div className="flex items-center gap-3">
              <img src="/logos/hubspot.svg" alt="HubSpot" className="h-10" />
              <span className="text-2xl font-semibold text-foreground/70">HubSpot</span>
            </div>
          </div>
        </div>
      </section>

      <section className="py-24 md:py-36">
        <div className="mx-auto max-w-6xl px-6">
          <p className="max-w-4xl text-2xl leading-relaxed text-foreground md:text-3xl lg:text-[32px] lg:leading-[1.4]">
            <strong>A new kind of engineering tool.</strong>{" "}
            <span className="text-muted-foreground">
              Purpose-built for managers with AI workflows at its core, Sevino
              sets a new standard for understanding and leading engineering
              teams.
            </span>
          </p>

          <div className="mt-24 grid gap-12 md:grid-cols-3">
            <div>
              <div className="mb-6 flex h-[200px] items-center justify-center rounded-xl border border-border/50 bg-muted/30">
                <div className="relative">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary/15">
                      <svg className="size-5 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    </div>
                    <div className="flex size-10 items-center justify-center rounded-full bg-emerald-400/15">
                      <svg className="size-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    </div>
                    <div className="flex size-10 items-center justify-center rounded-full bg-amber-400/15">
                      <svg className="size-5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 w-10 rounded-full bg-primary/30" />
                    <div className="h-1.5 w-10 rounded-full bg-emerald-400/30" />
                    <div className="h-1.5 w-10 rounded-full bg-amber-400/30" />
                  </div>
                </div>
              </div>
              <h3 className="text-sm font-semibold">Built for managers</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Designed around the problems EMs actually face — status meetings, context switching, and information overload.
              </p>
            </div>

            <div>
              <div className="mb-6 flex h-[200px] items-center justify-center rounded-xl border border-border/50 bg-muted/30">
                <div className="relative">
                  <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10">
                    <svg className="size-8 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a4 4 0 0 1 4 4c0 1.95-1.4 3.58-3.25 3.93"/><path d="M8.56 13.44A4 4 0 0 0 12 22a4 4 0 0 0 3.44-6.06"/><path d="M18 8a4 4 0 0 1-1.56 5.44"/><path d="M6 8a4 4 0 0 0 1.56 5.44"/><circle cx="12" cy="12" r="2"/></svg>
                  </div>
                  <div className="absolute -right-8 -top-4 flex items-center gap-1 rounded-full bg-muted/80 px-2 py-1 text-[10px] text-muted-foreground">
                    <div className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                    scanning
                  </div>
                  <div className="absolute -bottom-3 -left-10 flex items-center gap-1 rounded-full bg-muted/80 px-2 py-1 text-[10px] text-muted-foreground">
                    <div className="size-1.5 animate-pulse rounded-full bg-blue-400" />
                    analyzing
                  </div>
                  <div className="absolute -right-12 bottom-0 flex items-center gap-1 rounded-full bg-muted/80 px-2 py-1 text-[10px] text-muted-foreground">
                    <div className="size-1.5 animate-pulse rounded-full bg-amber-400" />
                    reporting
                  </div>
                </div>
              </div>
              <h3 className="text-sm font-semibold">Powered by AI agents</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                From blocker detection to weekly summaries, intelligent agents handle the repetitive work so you can focus on leading.
              </p>
            </div>

            <div>
              <div className="mb-6 flex h-[200px] items-center justify-center rounded-xl border border-border/50 bg-muted/30">
                <div className="text-center">
                  <div className="flex items-end justify-center gap-1">
                    <div className="h-6 w-3 rounded-sm bg-primary/20" />
                    <div className="h-10 w-3 rounded-sm bg-primary/30" />
                    <div className="h-14 w-3 rounded-sm bg-primary/40" />
                    <div className="h-8 w-3 rounded-sm bg-primary/30" />
                    <div className="h-16 w-3 rounded-sm bg-primary/50" />
                    <div className="h-12 w-3 rounded-sm bg-primary/40" />
                    <div className="h-20 w-3 rounded-sm bg-emerald-400/50" />
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-1.5">
                    <svg className="size-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>
                    <span className="text-xs font-semibold text-emerald-400">15 min</span>
                  </div>
                </div>
              </div>
              <h3 className="text-sm font-semibold">Designed for speed</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Metrics sync every 15 minutes. Blockers surface in real-time. Reports generate in seconds, not hours.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="border-t border-border/50 py-24 md:py-36">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 md:grid-cols-2 md:gap-16">
            <h2 className="text-3xl font-bold leading-tight tracking-tight md:text-[40px] md:leading-[1.15]">
              Surface blockers
              <br />
              before they derail
              <br />
              your sprint
            </h2>
            <div className="flex flex-col justify-end">
              <p className="text-muted-foreground leading-relaxed">
                Turn disconnected signals from GitHub, Linear, and Slack into
                actionable blockers that are detected, validated, and surfaced
                automatically.
              </p>
              <Link
                href="/dashboard"
                className="group mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                Learn more
                <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="mt-16 overflow-hidden rounded-xl border border-border/50 bg-[hsl(0_0%_8%)]">
            <div className="flex items-center justify-between border-b border-border/50 px-6 py-3">
              <div className="flex items-center gap-2">
                <svg className="size-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                <span className="text-sm font-semibold">Blockers & Attention Needed</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">4</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex gap-1">
                  <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-400">3 High</span>
                  <span className="rounded-full bg-orange-400/15 px-2 py-0.5 text-[10px] font-medium text-orange-400">1 Medium</span>
                </div>
                <button className="rounded border border-border px-2.5 py-1 text-xs text-muted-foreground">View all</button>
              </div>
            </div>
            <div className="divide-y divide-border/50">
              {[
                { severity: "high", color: "bg-red-500", title: "#34: Auth token refresh awaiting review", desc: "This item has had no review activity for 2 days and is stale.", source: "GitHub", id: "#34", owner: "Jordan Kim", time: "4d 16h", method: "Stale PR" },
                { severity: "high", color: "bg-red-500", title: "ENG-142: Payment flow redesign blocked by ENG-138", desc: "Blocked by ENG-138, which must complete API schema migration before the new flow can be implemented.", source: "Linear", id: "ENG-142", owner: "", time: "2d 3h", method: "Blocking relation" },
                { severity: "high", color: "bg-red-500", title: "ENG-107: Notification service deployment blocked", desc: "Marked as blocked and has seen no activity in 1 day; no explicit blocker dependency is listed.", source: "Linear", id: "ENG-107", owner: "Jordan Kim", time: "3d 3h", method: "State match" },
                { severity: "medium", color: "bg-orange-400", title: "Deploy pipeline timeout on staging", desc: "Slack escalation from #eng-alerts — staging deploys timing out after dependency update.", source: "Slack", id: "#eng-alerts", owner: "Alex C.", time: "6h", method: "Slack signal" },
              ].map((b) => (
                <div key={b.title} className="flex items-start gap-4 px-6 py-4">
                  <div className={`mt-1.5 size-2 shrink-0 rounded-full ${b.color}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium">{b.title}</div>
                        <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{b.desc}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                        <svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        {b.time}
                        <svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">{b.source}</span>
                      <span className="text-[10px] text-muted-foreground">{b.id}</span>
                      {b.owner && (
                        <>
                          <span className="text-[10px] text-muted-foreground">·</span>
                          <span className="text-[10px] text-muted-foreground">{b.owner}</span>
                        </>
                      )}
                      <span className="text-[10px] text-muted-foreground">·</span>
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">{b.method}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Stale PRs
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Linear tickets
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Slack escalations
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              AI validation
            </span>
          </div>
        </div>
      </section>

      <section className="border-t border-border/50 py-24 md:py-36">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 md:grid-cols-2 md:gap-16">
            <h2 className="text-3xl font-bold leading-tight tracking-tight md:text-[40px] md:leading-[1.15]">
              Ask Sevvy anything
              <br />
              about your team
            </h2>
            <div className="flex flex-col justify-end">
              <p className="text-muted-foreground leading-relaxed">
                An AI assistant that understands your team structure, project
                context, and historical trends. Ask questions in plain English
                and get answers backed by real data.
              </p>
              <Link
                href="/dashboard"
                className="group mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                Meet Sevvy
                <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="mt-16">
            <SevvyPreview />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Blockers
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Team metrics
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Slack drafting
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Sprint comparisons
            </span>
          </div>
        </div>
      </section>

      <section className="border-t border-border/50 py-24 md:py-36">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 md:grid-cols-2 md:gap-16">
            <h2 className="text-3xl font-bold leading-tight tracking-tight md:text-[40px] md:leading-[1.15]">
              Automated weekly
              <br />
              reports that write
              <br />
              themselves
            </h2>
            <div className="flex flex-col justify-end">
              <p className="text-muted-foreground leading-relaxed">
                AI-generated summaries of what shipped, what&apos;s blocked, and
                what needs attention — ready to share with your team or
                stakeholders in one click.
              </p>
              <Link
                href="/dashboard"
                className="group mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                See reports
                <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="mt-16">
            <ReportPreview />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              What shipped
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Blockers & risks
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Copy & export
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Send to Slack
            </span>
          </div>
        </div>
      </section>

      <section className="border-t border-border/50 py-24 md:py-36">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 md:grid-cols-2 md:gap-16">
            <h2 className="text-3xl font-bold leading-tight tracking-tight md:text-[40px] md:leading-[1.15]">
              Understand team
              <br />
              health at a glance
            </h2>
            <div className="flex flex-col justify-end">
              <p className="text-muted-foreground leading-relaxed">
                Track PR velocity, cycle time, blocker trends, and engineer
                workload — all in one dashboard that syncs every 15 minutes.
                Surface what matters without chasing updates.
              </p>
              <Link
                href="/dashboard"
                className="group mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                View dashboard
                <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>

          <div className="mt-16 grid gap-4 md:grid-cols-[380px_1fr]">
            <div className="overflow-hidden rounded-xl border border-border/50 bg-[hsl(0_0%_8%)] p-5">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">JK</div>
                <div>
                  <div className="text-sm font-semibold">Jordan Kim</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted-foreground">Engineering</span>
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Idle</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: "Open Tickets", value: "5" },
                  { label: "Open PRs", value: "2" },
                  { label: "Last Active", value: "1d" },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg bg-muted/50 p-2.5">
                    <div className="text-[10px] text-muted-foreground">{s.label}</div>
                    <div className="text-lg font-bold">{s.value}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between mb-1">
                  <div>
                    <div className="text-xs font-semibold">Code capacity</div>
                    <div className="text-[10px] text-muted-foreground">5 assigned — 2 completable by Fri</div>
                  </div>
                  <span className="rounded-full bg-red-500/10 px-1.5 py-0.5 text-[10px] font-medium text-red-400">Over capacity</span>
                </div>
                <div className="relative mt-2 h-1.5 rounded-full bg-muted">
                  <div className="absolute inset-y-0 left-0 w-[40%] rounded-full bg-primary" />
                  <div className="absolute inset-y-0 left-[40%] w-[20%] rounded-full bg-red-500/60" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-xs font-semibold mb-2">Active work</div>
                <div className="space-y-1.5">
                  {[
                    { id: "ENG-215", title: "User onboarding flow redesign", status: "In Progress" },
                    { id: "ENG-142", title: "Payment flow redesign", status: "Blocked" },
                    { id: "ENG-107", title: "Notification service deployment", status: "Blocked" },
                  ].map((item) => (
                    <div key={item.id} className="flex items-center gap-2 rounded-lg border border-border/50 px-2.5 py-1.5">
                      <span className="rounded bg-primary/80 px-1 py-0.5 text-[9px] font-medium text-primary-foreground">Linear</span>
                      <span className="text-[10px] font-mono text-muted-foreground">{item.id}</span>
                      <span className="min-w-0 flex-1 truncate text-xs">{item.title}</span>
                      <span className={`shrink-0 text-[10px] ${item.status === "Blocked" ? "text-red-400" : "text-muted-foreground"}`}>{item.status}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-4">
                <div className="text-xs font-semibold mb-2">Blockers</div>
                <div className="space-y-1.5">
                  {[
                    { title: "#34: Auth token refresh awaiting review", desc: "No review activity for 4 days", time: "4d", source: "GitHub" },
                    { title: "ENG-107: Notification service blocked", desc: "Marked blocked, no recent activity", time: "3d", source: "Linear" },
                  ].map((b) => (
                    <div key={b.title} className="rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2">
                      <div className="flex items-start gap-2">
                        <svg className="size-3.5 mt-0.5 shrink-0 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium">{b.title}</div>
                          <div className="mt-0.5 text-[10px] text-muted-foreground">{b.desc}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-[10px] text-red-400">{b.time}</span>
                          <span className="rounded border border-border px-1 text-[10px] text-muted-foreground">{b.source}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-4">
                <div className="text-xs font-semibold mb-2">Activity this week</div>
                <div className="flex items-end justify-between gap-2 h-12">
                  {[
                    { day: "Mon", val: 0.8 },
                    { day: "Tue", val: 0.6 },
                    { day: "Wed", val: 0.9 },
                    { day: "Thu", val: 0.3 },
                    { day: "Fri", val: 0 },
                  ].map((d) => (
                    <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex w-full items-end justify-center h-8">
                        <div className="w-full max-w-6 rounded-sm bg-primary/30" style={{ height: `${d.val * 100}%`, minHeight: d.val > 0 ? 3 : 0 }} />
                      </div>
                      <span className="text-[9px] text-muted-foreground">{d.day}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex gap-2 border-t border-border/50 pt-4">
                {["Status summary", "Prep 1:1", "Flag risks"].map((label) => (
                  <button key={label} className="flex-1 rounded-lg border border-border px-2 py-1.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted/50">
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="overflow-hidden rounded-xl border border-border/50 bg-[hsl(0_0%_8%)]">
                <div className="grid grid-cols-4 gap-3 p-5">
                  {[
                    { label: "Tickets Completed", value: "46", change: "+254%", up: true },
                    { label: "PRs Merged", value: "48", change: "+167%", up: true },
                    { label: "Avg Cycle Time", value: "1.8d", change: "-22%", up: true },
                    { label: "Active Blockers", value: "4", change: "+2", up: false },
                  ].map((m) => (
                    <div key={m.label} className="rounded-lg border border-border/50 px-4 py-3">
                      <div className="text-xs text-muted-foreground">{m.label}</div>
                      <div className="mt-1 text-2xl font-bold">{m.value}</div>
                      <div className={`mt-0.5 text-xs ${m.up ? "text-emerald-400" : "text-red-400"}`}>{m.change}</div>
                    </div>
                  ))}
                </div>
                <div className="px-5 pb-5">
                  <div className="rounded-lg border border-border/50">
                    <div className="flex items-center justify-between border-b border-border/50 px-4 py-2">
                      <span className="text-sm font-semibold">Team Activity</span>
                      <span className="text-xs text-muted-foreground">3 engineers</span>
                    </div>
                    <div className="divide-y divide-border/50">
                      {[
                        { initials: "AC", name: "Alex Chen", tickets: 3, prs: 0, status: "Active" },
                        { initials: "MP", name: "Maya Patel", tickets: 2, prs: 0, status: "Active" },
                        { initials: "JK", name: "Jordan Kim", tickets: 5, prs: 2, status: "Idle" },
                      ].map((e) => (
                        <div key={e.initials} className="flex items-center gap-3 px-4 py-2">
                          <div className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-bold">{e.initials}</div>
                          <span className="min-w-0 flex-1 truncate text-sm">{e.name}</span>
                          <span className="text-xs text-muted-foreground">{e.tickets} tickets</span>
                          <span className="text-xs text-muted-foreground">{e.prs} PRs</span>
                          <span className="text-xs text-muted-foreground">{e.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-hidden rounded-xl border border-border/50 bg-[hsl(0_0%_8%)] p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <svg className="size-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
                    <span className="text-sm font-semibold">Delivery Pulse</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">Last synced Mar 18, 12:45 AM</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    { icon: "✓", color: "text-emerald-400 bg-emerald-400/10", label: "Shipped this week", value: "46 tickets · 48 PRs" },
                    { icon: "→", color: "text-blue-400 bg-blue-400/10", label: "In progress", value: "10 tickets · 2 PRs" },
                    { icon: "!", color: "text-red-400 bg-red-400/10", label: "Blocked / at risk", value: "3 tickets · 1 PR" },
                    { icon: "★", color: "text-amber-400 bg-amber-400/10", label: "Upcoming (next sprint)", value: "8 tickets planned" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-start gap-3 rounded-lg border border-border/50 p-3">
                      <div className={`flex size-7 shrink-0 items-center justify-center rounded-md text-xs ${item.color}`}>{item.icon}</div>
                      <div>
                        <div className="text-[10px] text-muted-foreground">{item.label}</div>
                        <div className="mt-0.5 text-sm font-semibold">{item.value}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <div className="text-xs font-semibold mb-2">Sprint progress</div>
                  <div className="relative h-2 rounded-full bg-muted">
                    <div className="absolute inset-y-0 left-0 w-[68%] rounded-full bg-emerald-500" />
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                    <span>68% complete</span>
                    <span>3 days remaining</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              PR velocity
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Cycle time
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              Engineer workload
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-muted-foreground/40" />
              15-min sync
            </span>
          </div>
        </div>
      </section>

      <section id="process" className="border-t border-border/50 py-24 md:py-36">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 md:grid-cols-2 md:gap-16">
            <h2 className="text-3xl font-bold leading-tight tracking-tight md:text-[40px] md:leading-[1.15]">
              Up and running
              <br />
              in under 5 minutes
            </h2>
            <div className="flex flex-col justify-end">
              <p className="text-muted-foreground leading-relaxed">
                No config files. No infrastructure. Connect your tools with one-click
                OAuth and Sevino starts syncing data immediately.
              </p>
            </div>
          </div>

          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                time: "30 sec",
                title: "Connect your tools",
                description: "One-click OAuth for GitHub, Linear, and Slack. No API keys, no config files — just authorize and go.",
              },
              {
                step: "02",
                time: "2 min",
                title: "Data syncs automatically",
                description: "Background jobs pull metrics every 15 minutes. Blockers are detected and validated by AI in real-time.",
              },
              {
                step: "03",
                time: "Instant",
                title: "Lead with clarity",
                description: "Open your dashboard to a clear picture of team health. Ask Sevvy questions. Get weekly reports on autopilot.",
              },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-border/50 bg-[hsl(0_0%_8%)] p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-primary">Step {item.step}</span>
                  <span className="rounded-full bg-emerald-400/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400">{item.time}</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-12 flex items-center justify-center gap-4">
            <div className="flex items-center gap-3 rounded-full border border-border/50 bg-muted/30 px-5 py-2.5">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <svg key={i} className="size-4 text-emerald-400" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                ))}
              </div>
              <span className="text-sm text-muted-foreground">Average setup time: <strong className="text-foreground">4 min 32 sec</strong></span>
            </div>
          </div>
        </div>
      </section>

      <section id="contact" className="border-t border-border/50 py-24 md:py-36">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-3xl font-bold tracking-tight md:text-[40px] md:leading-[1.15]">
            Ready to lead with clarity?
          </h2>
          <p className="mt-4 text-muted-foreground">
            Join engineering leaders who&apos;ve replaced guesswork with
            real-time intelligence. Set up in under 5 minutes.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-foreground px-6 py-2.5 text-sm font-medium text-background transition-colors hover:bg-foreground/90"
            >
              Get started for free
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/50 py-12">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 md:grid-cols-4">
            <div>
              <div className="flex items-center gap-2.5">
                <img src="/logo-white.svg" alt="Sevino" className="h-7" />
                <span className="text-base font-semibold tracking-tight">
                  Sevino
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                The intelligence layer for engineering leaders.
              </p>
            </div>
            {[
              {
                title: "Product",
                links: ["Features", "Pricing", "Changelog", "Docs"],
              },
              {
                title: "Company",
                links: ["About", "Blog", "Careers", "Contact"],
              },
              {
                title: "Legal",
                links: ["Privacy", "Terms", "Security"],
              },
            ].map((section) => (
              <div key={section.title}>
                <h4 className="mb-3 text-sm font-medium">{section.title}</h4>
                <ul className="space-y-2">
                  {section.links.map((link) => (
                    <li key={link}>
                      <Link
                        href="#"
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-12 border-t border-border/50 pt-6 text-center text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} Sevino. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
