# Sevino — Ship-Readiness Product Requirements

**Author:** CPO
**Date:** 2026-03-18
**Status:** Draft
**Audience:** CTO / Engineering Lead

---

## Context

Sevino is an Engineering Manager Intelligence Platform that aggregates GitHub, Linear, and Slack data to surface team health metrics, blockers, and weekly reports. The core product loop works end-to-end: background sync every 15 minutes, real-time dashboard, AI chat across all three platforms, and auto-generated weekly reports.

**Current state:** Functional single-tenant prototype. One team's data, no authentication, no onboarding, several UI pages are non-functional shells. No billing.

**Target customer:** Engineering Managers at seed-to-Series-A startups (5–30 engineers) who currently spend 3–5 hours/week manually tracking delivery health across GitHub, Linear, and Slack.

## Goals & Milestones

### Lock in a paying design partner

Get the product to a state where we can onboard one real team as a **paying founding partner**. They pay a discounted rate, get direct access to the team and roadmap influence, and use the product daily. Paying customers give harder, more honest feedback than free users — and it validates willingness to pay, not just willingness to try.

**Definition of done:** One external team is paying for Sevino, using it daily for at least 2 weeks, and we have a feedback channel to iterate with them.

---

## Phase 1 — Design Partner Ready

*Everything needed to put the product in front of one real, paying team and start learning.*

The design partner is a **paying founding partner** — not a free beta user. They pay a discounted rate in exchange for direct access to the team, roadmap influence, and early-adopter pricing locked in long-term. This is critical: paying customers use the product with intent, give blunt feedback, and validate willingness to pay — not just willingness to click around.

The partner will be onboarded with our help (white-glove), but the product itself must be functional enough that they use it independently after setup. We must be able to observe how they use it and collect feedback without being in the room.

---

### 1.1 Authentication & User Identity

**Problem:** The app is completely open. Anyone with the URL can access all data, trigger syncs, and use the AI chat (which incurs API costs on our account).

**Requirements:**

- Users must sign up and log in before accessing any part of the product
- Support email magic link as the primary auth method
- Support Google OAuth as a secondary auth method (most startups use Google Workspace)
- All dashboard pages, API endpoints, and background job triggers must reject unauthenticated requests
- A user belongs to exactly one organization (for now — multi-org can come later)
- Session expiry: 30 days with sliding window refresh

**Acceptance criteria:**
- Visiting `/dashboard` while logged out redirects to `/login`
- API calls without a valid session return 401
- A new user can go from landing page to logged-in dashboard in under 60 seconds

---

### 1.2 Organizations & Multi-Tenancy

**Problem:** The entire database assumes a single team. Every query returns all data globally. We need at minimum two tenants: our own team (for dogfooding) and the design partner's team. Their data must be completely isolated.

**Requirements:**

- Every piece of data in the system must belong to an organization
- Queries must never return data from another organization, even if there is a bug in application code (enforce at the database level)
- The first user to sign up for an organization becomes its owner
- Owners can invite team members by email
- Organization settings (connected accounts, data scope, sync preferences) are scoped per-org
- Background sync jobs must run independently per organization

**Acceptance criteria:**
- Our team and the design partner's team see completely isolated data on the same instance
- A database-level policy prevents cross-org data access regardless of application bugs
- Deleting an organization removes all its data

---

### 1.3 Onboarding Flow

**Problem:** Setting up a new team currently requires manually writing SQL into the database. For the design partner, we can help with setup — but the flow itself must exist in-product so we can test and refine it before self-serve.

**Requirements:**

The onboarding flow should guide a new user through setup in this order:

1. **Create organization** — name, optional logo
2. **Connect integrations** — GitHub, Linear, and Slack via OAuth. At minimum GitHub + one of Linear/Slack must be connected to proceed. Show clear status for each (connected / not connected / error)
3. **Select data scope** — after connecting, fetch and display available GitHub repos, Linear teams, and Slack channels. Let the user select which ones Sevino should monitor. Default to all, but allow narrowing
4. **Map team members** — auto-detect engineers from connected platforms (GitHub org members, Linear team members). Let the user confirm, merge duplicates (same person across platforms), and remove non-engineering members
5. **First sync** — trigger an initial data pull and show progress. Once complete, redirect to the dashboard

**Why this matters for design partner:** Even though we'll sit with them during setup, having a real onboarding flow lets us observe where they get confused, what takes too long, and what questions they ask. This directly informs any future self-serve flow.

**Acceptance criteria:**
- A non-technical EM can complete onboarding with minimal guidance
- The entire flow takes under 10 minutes for a team of 10
- If an OAuth connection fails, the user gets a clear error and can retry without starting over
- The user can return to any onboarding step later from settings

---

### 1.4 Blocker Management

**Problem:** Blockers are detected automatically but there is no way to act on them. This will be the design partner's first complaint — guaranteed.

**Requirements:**

- Allow dismissing a blocker with a reason (resolved / false positive / won't fix)
- Dismissed blockers must not reappear in future sync cycles
- Show a "Recently resolved" section or filter so users can see what was unblocked
- Track time-to-resolution: how long from first detection to dismissal

**Not needed yet:** Manual blocker creation (wait for design partner to ask for it).

**Acceptance criteria:**
- A user can dismiss a blocker and it stays dismissed even after the next sync
- The weekly report reflects resolved blockers accurately
- Dashboard "active blockers" count excludes dismissed items

---

### 1.5 Connected Accounts & Data Scope (functional backend)

**Problem:** Both pages exist as static UI shells with hardcoded demo data and non-functional buttons. The design partner will need to adjust their scope (add a new repo, remove a noisy Slack channel) without asking us.

**Requirements:**

- **Connected accounts:** Show real OAuth connection status. Allow connecting/disconnecting integrations. Handle expired tokens with a "Reconnect" prompt. Show last successful sync time per integration.
- **Data scope:** Display actual repos, teams, and channels from connected integrations. Allow adding/removing items. Changes take effect on the next sync cycle. Show count of monitored vs. available items.

**Acceptance criteria:**
- A user can disconnect GitHub and the next sync cycle skips GitHub data without errors
- Removing a repo from scope stops its PRs from appearing in metrics within one sync cycle
- If a token expires, the user sees a banner prompting reconnection

---

### 1.6 Profile & Settings (functional backend)

**Problem:** Profile inputs don't save. Settings dropdowns are non-functional. The design partner will try to change their timezone and be confused when it doesn't stick.

**Requirements:**

- Users can edit and save their display name
- Users can set their timezone (affects how dates are displayed)
- Users can set their preferred date format
- Organization owners can edit the organization name
- All preferences persist across sessions
- Theme selection works (already functional — verify it persists)

**Not needed yet:** Sync interval configuration (keep hardcoded at 15 min), auto-refresh toggle.

**Acceptance criteria:**
- A user in PST sees blocker detection times in Pacific, not UTC
- Preferences survive logging out and back in

---

### 1.7 Usage Controls & Rate Limiting

**Problem:** The AI chat endpoint calls Claude and Composio with zero throttling. Even with one design partner, a curious engineer could run up our bill exploring the chat.

**Requirements:**

- Rate limit the chat endpoint per user (suggest: 50 messages/hour, 500/day)
- Rate limit report generation (suggest: 5 reports/day per org)
- Rate limit manual sync triggers (suggest: 1 per 5 minutes per org)
- Show the user a clear message when they hit a limit, including when it resets
- Track token usage per organization for internal cost visibility

**Acceptance criteria:**
- A user who exceeds the chat rate limit sees a friendly message, not a 500 error
- We can query per-org API cost at any time

---

### 1.8 Feedback Mechanism

**Problem:** The entire point of the design partner phase is to learn. We need a low-friction way for them to tell us what's broken, confusing, or missing — without leaving the product.

**Requirements:**

- In-app feedback widget (persistent button on every page, opens a small form)
- Fields: free-text description, optional screenshot attachment, auto-captured page URL and timestamp
- Feedback is sent to a shared channel (Slack channel or Linear project) where our team can triage
- Optional: NPS-style prompt ("How useful was Sevino this week?") shown once per week, dismissable

**Acceptance criteria:**
- A user can submit feedback in under 30 seconds without leaving the dashboard
- Our team receives the feedback within 1 minute in a dedicated channel
- We can see all feedback from the design partner in one place

---

### 1.9 Landing Page & Waitlist

**Problem:** We need a way to build pipeline while the design partner validates the product. People who discover Sevino before we're ready for self-serve should be able to express interest and join a waitlist — not hit a dead end. The landing page also serves as the pitch asset when we reach out to design partner candidates.

**Requirements:**

- **Landing page** with: hero section (clear value prop), feature overview with screenshots/GIFs, a short demo video (60–90 seconds, can be a Loom), "who this is for" section, and a footer
- **Waitlist CTA** (not "Start free trial" — we're not ready for self-serve). Collect: email, company name, team size, which tools they use (GitHub/Linear/Slack). This data helps us prioritize who to reach out to first
- **Waitlist confirmation:** After signup, show a confirmation page ("You're on the list. We're onboarding teams in small batches and will reach out soon.") and send a confirmation email
- **Closed beta framing:** Make it clear this is early. Language like "We're onboarding a small number of founding partners" — not "coming soon" (which sounds like vaporware). Emphasize they'll get direct access to the team, roadmap input, and founding partner pricing
- **No pricing on the page yet.** Pricing is discussed on the sales call, not published. We want flexibility to experiment with the founding partner rate
- **Social proof section:** Placeholder for now. Once the design partner is live, add their testimonial/logo (with permission)

**Why this matters:** The landing page is how we find the design partner. We share it in communities, on LinkedIn, in Slack groups for EMs. The waitlist tells us who's interested and how big the market is. It also forces us to articulate the value prop clearly — which sharpens our pitch.

**Acceptance criteria:**
- A visitor understands what Sevino does within 30 seconds
- Waitlist signup takes under 15 seconds (email + 3 fields)
- We can export the waitlist as a CSV or view it in a dashboard
- Page loads in under 2 seconds
- Demo video autoplays (muted) or is one click to play

---

### 1.10 Founding Partner Billing (zero engineering effort)

**Problem:** The design partner must be a paying customer. Paying changes the psychology — they'll demand more, use it harder, and their feedback carries the weight of "I'm paying for this and it doesn't work" rather than "this is a nice free thing but I'm busy." It also validates willingness to pay before we invest in self-serve.

**How this works:**

This is a **manual, off-product process** — no billing code in the app.

1. We identify a design partner candidate from the waitlist (or our network)
2. We reach out personally, hop on a call, demo the product
3. If they're in, we send them a **Stripe Payment Link** (created in the Stripe dashboard — zero code, takes 2 minutes)
4. They click, enter a card, subscription starts
5. We manually create their org in the app and onboard them white-glove
6. Invoices/receipts are handled automatically by Stripe
7. If payment fails or they want to cancel, they email us — we handle it in the Stripe dashboard

**Founding partner terms:**
- 50% off the eventual list price, locked in for 12 months (suggest: ~$49/mo — finalize based on cost model)
- Full product access (no feature gating)
- Direct Slack channel with our team
- Weekly feedback session (30 min call or async)
- Roadmap input: their top requests get prioritized
- Testimonial/case study clause (with their approval)
- 30-day money-back guarantee, no questions asked

**What this is NOT:**
- No Stripe integration in the codebase
- No in-app billing page, plan picker, or subscription management
- No free trial flow (they commit after a demo/call)
- No usage enforcement or plan limits

**Acceptance criteria:**
- Design partner receives a Stripe Payment Link, enters a card, and is charged monthly
- Zero engineering time spent on billing — this is entirely a Stripe dashboard + manual ops workflow
- Founding partner agreement signed covering terms above

---

### 1.11 Basic Error Tracking

**Problem:** When the design partner hits a bug, we need to know about it before they tell us — ideally with enough context to reproduce it.

**Requirements:**

- All unhandled exceptions captured and reported to an error tracking service (Sentry recommended)
- Errors include: user ID, org ID, page URL, and request ID
- Critical alerts for: sync failures, chat endpoint errors, auth failures
- A health check endpoint for uptime monitoring

**Acceptance criteria:**
- A failing sync generates an alert within 5 minutes
- Engineering can diagnose a design partner's bug report by searching errors with their org ID

---

### 1.12 Remove Development Artifacts

**Problem:** Test/debug endpoints are publicly accessible and execute real API calls.

**Requirements:**

- All `/api/test/*` endpoints must be removed or disabled in production
- All hardcoded demo data replaced with real data or empty states
- Dead code cleaned up (unused hooks, stub implementations)

**Acceptance criteria:**
- No test endpoints respond in production
- No page displays hardcoded sample data

---

### Phase 1 Exit Criteria

Before inviting the design partner:
- [ ] Landing page live with waitlist collecting signups
- [ ] Demo video recorded and embedded on landing page
- [ ] Two orgs (ours + theirs) fully isolated on the same instance
- [ ] Design partner's EM completes onboarding with us present, in under 15 minutes
- [ ] Dashboard, blockers, chat, and weekly reports all work with their real data
- [ ] They can dismiss blockers, browse chat history, adjust data scope, and change settings
- [ ] Stripe Payment Link created and sent — design partner is paying monthly
- [ ] Founding partner agreement signed (discounted rate, feedback commitment, testimonial clause)
- [ ] Feedback widget is live and wired to our triage channel
- [ ] Error tracking is capturing production exceptions
- [ ] Rate limits are in place on all cost-incurring endpoints
- [ ] Waitlist has 20+ signups to build pipeline

---

