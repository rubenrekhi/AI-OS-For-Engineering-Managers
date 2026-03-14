# EM Intelligence Platform — Implementation Plan

> **Branch strategy:** Each technology gets its own branch off `main`. Complete, test, PR, merge, then move to the next.

---

## Phase 1 — Supabase `feat/supabase`

### Step 1: Create the project _(manual)_
- Create a new project on [supabase.com](https://supabase.com)
- Go to **SQL Editor** and run the full migration from `docs/database_schema.md`
- This creates all 7 tables + indexes + seeds the initial `dashboard_metrics` row

### Step 2: Add env vars _(manual)_
Create `.env.local` in the project root:
```
NEXT_PUBLIC_SUPABASE_URL=        # Project Settings → API → Project URL
SUPABASE_SERVICE_ROLE_KEY=       # Project Settings → API → service_role key
```

### Step 3: Wire `src/lib/supabase.ts` _(code)_
- Initialise Supabase client using the two env vars
- Server-side only — uses service role key, bypasses RLS

### Step 4: Wire `src/lib/config.ts` _(code)_
- `getTeamConfig()` — reads single row from `team_config`, caches in memory
- `getEngineers()` — reads active engineers from `engineers`, caches in memory
- `invalidateCache()` — clears cache (called at start of each cron run)

### Step 5: Wire the 3 dashboard API routes _(code)_
- `GET /api/dashboard/metrics` → simple SELECT on `dashboard_metrics`
- `GET /api/dashboard/blockers` → SELECT on `blocked_items` ORDER BY `stale_hours DESC`
- `GET /api/dashboard/activity` → SELECT on `team_activity`, sortable via `?sort=` query param

### Step 6: Seed test data + verify _(manual + test)_
- Insert a row into `team_config` via Supabase dashboard
- Insert 2-3 rows into `engineers` via Supabase dashboard
- Run `npm run dev` and hit each route in the browser — confirm real data returns

### Step 7: PR + merge

---

## Phase 2 — Composio `feat/composio`

### Step 1: Create account + connect tools _(manual)_
- Sign up at [platform.composio.dev](https://platform.composio.dev)
- Connect GitHub, Linear, and Slack accounts
- Note your `COMPOSIO_API_KEY` and `COMPOSIO_CONNECTION_ID`

### Step 2: Add env vars _(manual)_
```
COMPOSIO_API_KEY=
COMPOSIO_CONNECTION_ID=
```

### Step 3: Wire `src/lib/composio.ts` _(code)_
- Initialise Composio client with `VercelProvider`
- `getChatTools(userId)` — agent mode, returns 30 curated tools for the chatbot
- `executeTool(userId, toolSlug, params)` — direct mode, used by cron + summary

### Step 4: Verify tool connections _(test)_
- Write a quick test script to call `executeTool` with a simple GitHub or Linear action
- Confirm data comes back correctly before wiring into the cron

### Step 5: PR + merge

---

## Phase 3 — Inngest `feat/inngest`

### Step 1: Create account + connect _(manual)_
- Sign up at [app.inngest.com](https://app.inngest.com)
- Install the Vercel integration (auto-configures `INNGEST_EVENT_KEY` + `INNGEST_SIGNING_KEY`)
- For local dev, add those keys to `.env.local` manually from the Inngest dashboard

### Step 2: Add env vars _(manual)_
```
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
```

### Step 3: Wire `src/inngest/client.ts` _(code)_
- Initialise Inngest client with app ID `sevino`

### Step 4: Wire `src/app/api/inngest/route.ts` _(code)_
- Inngest serve endpoint — registers all background functions

### Step 5: Wire `src/inngest/dashboard-sync.ts` _(code)_
Cron every 15 min — full data pipeline:
1. Load `team_config` + `engineers` from Supabase
2. Fetch GitHub PRs per repo (open + closed) via Composio direct-execute
3. Fetch Linear states → identify blocked + done state IDs
4. Fetch Linear issues for the team
5. Aggregate: PR counts, ticket counts, trends, stale PRs, blocked tickets, per-engineer activity
6. Write to Supabase: upsert `dashboard_metrics`, delete+insert `blocked_items`, upsert `team_activity`

### Step 6: Wire `src/services/` _(code)_
- `engineers.ts` — `resolveEngineerByGithub()`, `resolveEngineerByLinear()`
- `blockers.ts` — `detectStalePRs()`, `detectBlockedTickets()`
- `dashboard.ts` — `aggregatePRCounts()`, `aggregateTicketCounts()`, `computeTrend()`

### Step 7: Test cron locally _(test)_
- Use Inngest dev server (`npx inngest-cli@latest dev`) to trigger the cron manually
- Verify data appears in Supabase tables after the run

### Step 8: PR + merge

---

## Phase 4 — Claude + Chat `feat/claude`

### Step 1: Add env var _(manual)_
```
ANTHROPIC_API_KEY=       # console.anthropic.com
```

### Step 2: Wire `src/lib/ai.ts` _(code)_
- Initialise Claude provider via Vercel AI SDK
- Export `claude` model instance + `MODEL_ID` constant

### Step 3: Wire `src/app/api/chat/route.ts` _(code)_
- POST: stream Claude response with Composio tools via `streamText()`
- Load team context from `team_config` for system prompt
- Persist conversation to `chat_sessions` after stream completes

### Step 4: Wire `src/types/schemas.ts` _(code)_
- Define all Zod schemas: `WeeklyReportSchema`, `DashboardMetricsSchema`, `ChatMessageSchema`

### Step 5: Test chat _(test)_
- Hit `POST /api/chat` with a test message via curl or a REST client
- Confirm Claude responds and tool calls go through Composio

### Step 6: PR + merge

---

## Phase 5 — Weekly Summary `feat/summary`

### Step 1: Wire `src/inngest/generate-summary.ts` _(code)_
Multi-step Inngest function:
- **Step 1 — Gather data:** Composio direct-execute for PRs, Linear issues/states/cycles, Slack messages
- **Step 2 — Synthesize:** `generateObject()` with Claude + `WeeklyReportSchema` Zod schema
- **Step 3 — Store:** Update `weekly_reports` row with `status: completed` + `report_data`

### Step 2: Wire `src/app/api/summary/route.ts` _(code)_
- `POST /api/summary` — insert `weekly_reports` row (`status: generating`), fire `summary/generate` Inngest event
- `GET /api/summary?id={reportId}` — poll report status
- `GET /api/summary` — fetch latest completed report

### Step 3: Wire `src/services/summary.ts` _(code)_
- `buildSummarySystemPrompt()` — constructs Claude system prompt with team context
- `getReportingPeriod()` — returns current week's Monday–Sunday date range

### Step 4: Wire `src/types/database.ts` _(code)_
- TypeScript interfaces for all 7 Supabase tables

### Step 5: Test summary generation _(test)_
- Trigger `POST /api/summary`
- Poll `GET /api/summary?id={reportId}` until `status: completed`
- Confirm `report_data` is populated with the 4-section structure

### Step 6: PR + merge

---

## Phase 6 — End-to-end verification

- Run full cron cycle manually via Inngest dev server
- Generate a weekly summary and confirm all 4 sections render
- Send chat messages that trigger GitHub, Linear, and Slack tool calls
- Confirm `SyncStatus` shows correct `synced_at` timestamp

---

## Current Status

| Phase | Status |
|---|---|
| Phase 1 — Supabase | 🔄 In progress |
| Phase 2 — Composio | ⏳ Not started |
| Phase 3 — Inngest | ⏳ Not started |
| Phase 4 — Claude + Chat | ⏳ Not started |
| Phase 5 — Weekly Summary | ⏳ Not started |
| Phase 6 — End-to-end | ⏳ Not started |
