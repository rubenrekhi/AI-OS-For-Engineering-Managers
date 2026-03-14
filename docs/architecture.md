# EM Intelligence Platform — Architecture

> **Stack:** Next.js 14 · Vercel · Supabase · Inngest · Composio · Claude Sonnet (via Vercel AI SDK)
> **Auth:** None (single-user demo). No middleware, no JWT, no RLS.

---

## Project Structure

```
app/
  (dashboard)/
    page.tsx                     # Dashboard home: Delivery Pulse + Blockers + Team Activity
    layout.tsx                   # Dashboard shell: nav bar, chatbot panel mount
    summary/
      page.tsx                   # Weekly summary view with generate button
  api/
    chat/route.ts                # POST: chatbot endpoint (streamText + Composio tools)
    summary/route.ts             # POST: trigger summary generation | GET: fetch latest report
    dashboard/
      metrics/route.ts           # GET: read dashboard_metrics from Supabase
      blockers/route.ts          # GET: read blocked_items from Supabase
      activity/route.ts          # GET: read team_activity from Supabase
    inngest/route.ts             # Inngest serve endpoint (registers all functions)
  layout.tsx                     # Root layout: fonts, Tailwind, global providers

components/
  dashboard/
    DeliveryPulse.tsx            # PR/ticket counts + trend arrows
    BlockersList.tsx             # Blocked items table with source links
    TeamActivity.tsx             # Sortable engineer activity table
    SyncStatus.tsx               # "Last updated X minutes ago" badge
  chat/
    ChatPanel.tsx                # Side panel: message list + input
    ChatMessage.tsx              # Single message with source citations
  summary/
    WeeklyReport.tsx             # 4-section report display component
    GenerateButton.tsx           # Trigger button with loading state

inngest/
  client.ts                      # Inngest client initialization
  dashboard-sync.ts              # Cron: fetch via Composio → write to Supabase
  generate-summary.ts            # Step fn: gather data → Claude → store report

lib/
  composio.ts                    # Composio SDK init + tool fetching helpers
  supabase.ts                    # Supabase client (server-side)
  ai.ts                          # Vercel AI SDK config + Claude provider setup
  config.ts                      # Reads team_config + engineers from Supabase, caches in memory

types/
  schemas.ts                     # All Zod schemas: WeeklyReport, DashboardMetrics, ChatMessage, etc.
  database.ts                    # TypeScript types matching Supabase tables
```

---

## Architecture Layers

| Layer | Technologies |
|---|---|
| Frontend | Next.js App Router, Tailwind CSS, shadcn/ui |
| API | Next.js API Routes (`/api/chat`, `/api/summary`, `/api/dashboard/*`, `/api/inngest`) |
| AI | Vercel AI SDK · Claude Sonnet · `streamText()` for chat · `generateObject()` for summary · Zod schemas |
| Async / Background | Inngest — dashboard sync cron (15 min) + on-demand summary generator |
| External APIs | Composio SDK — GitHub (10 tools) · Linear (10 tools) · Slack (10 tools) |
| Database | Supabase (Postgres) — 7 tables, no RLS, no pgvector |
| Deploy | Vercel — single deploy, Edge + Serverless, preview on every PR |

---

## Database Tables

```sql
team_config        -- single row: repos, team ID, slack channels, stale threshold
engineers          -- identity mappings (GitHub username ↔ Linear user ↔ display name)
dashboard_metrics  -- single row, upserted every 15 min by cron
blocked_items      -- deleted + re-inserted every sync
team_activity      -- one row per engineer, upserted by engineer_id
chat_sessions      -- messages: JSONB array, appended after each exchange
weekly_reports     -- status: 'generating' | 'completed' | 'failed', report_data: JSONB
```

---

## Environment Variables

```bash
COMPOSIO_API_KEY              # platform.composio.dev
COMPOSIO_CONNECTION_ID        # linked GitHub/Linear/Slack accounts
ANTHROPIC_API_KEY             # console.anthropic.com
NEXT_PUBLIC_SUPABASE_URL      # Supabase project URL
SUPABASE_SERVICE_ROLE_KEY     # server-side only, bypasses RLS
INNGEST_EVENT_KEY             # auto-configured via Vercel integration
INNGEST_SIGNING_KEY           # auto-configured via Vercel integration
```

---

## Data Flows

### Dashboard (read-only, cache-backed)

The dashboard **never calls external APIs**. It reads from Supabase cache tables populated by the Inngest cron.

**Cron flow (`dashboard-sync`, every 15 min):**
1. Read `team_config` + `engineers` from Supabase
2. Composio direct-execute: `GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY` (per repo, open + closed)
3. Composio direct-execute: `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST` (open PRs → detect staleness)
4. Composio direct-execute: `LINEAR_LIST_LINEAR_STATES` → find Blocked/Done state IDs
5. Composio direct-execute: `LINEAR_LIST_LINEAR_ISSUES` (all issues for team)
6. TypeScript aggregation: count trends, filter blockers, group by engineer
7. Supabase upsert: `dashboard_metrics`, `blocked_items` (delete+insert), `team_activity`

**Page load flow:**
1. Three parallel `fetch` calls: `GET /api/dashboard/metrics|blockers|activity`
2. Each route does a simple `SELECT` — no joins, no computation
3. Components render: `DeliveryPulse` → `BlockersList` → `TeamActivity` → `SyncStatus`

### Chatbot (live, LLM-driven)

Every answer is live — no pre-fetched data, no caching.

**Flow per message:**
1. `ChatPanel` POSTs to `/api/chat` with `{ message, sessionId, history }`
2. Route creates Composio session, fetches 30 curated tools as Vercel AI SDK tool definitions
3. Loads system prompt with team context from `team_config`
4. `streamText()` → Claude Sonnet with tools
5. Claude emits tool calls → Vercel AI SDK hands them to Composio → Composio injects OAuth token → real API call → result fed back to Claude
6. Claude synthesizes answer with source URLs, streams tokens back
7. After stream completes: append `{ userMessage, assistantResponse }` to `chat_sessions.messages`

**Session continuity:** Full conversation history is sent on every request. Session ID lives in React state; reloaded from Supabase on page refresh.

### Weekly Summary (hybrid: direct fetch → LLM synthesis)

Runs as an Inngest multi-step function (handles Vercel timeout limits; each step retries independently).

**Flow:**
1. User clicks button → `POST /api/summary`
2. Route inserts `weekly_reports` row (`status: 'generating'`), fires `summary/generate` Inngest event
3. Frontend polls `GET /api/summary?id={reportId}` every 2–3s
4. **Inngest Step 1 — Gather data (no LLM):** Composio direct-execute for PRs, tickets, Slack messages (`SLACK_SEARCH_MESSAGES` with keywords: "blocked", "delayed", "risk", team names)
5. **Inngest Step 2 — Synthesize (Claude):** `generateObject()` + `WeeklyReport` Zod schema → typed JSON with 4 sections: `whatShipped`, `whatsBlocked`, `keyRisks`, `nextPriorities`
6. **Inngest Step 3 — Store:** Update `weekly_reports` row: `status: 'completed'`, `report_data`, `generation_time_ms`. On failure: `status: 'failed'`, `error_message`
7. Poll detects `status: 'completed'` → `WeeklyReport` component renders

---

## API Routes

| Route | Method | Purpose | Touches |
|---|---|---|---|
| `/api/chat` | POST | Stream Claude response with Composio tool calls | Composio, Claude, Supabase (`chat_sessions`) |
| `/api/summary` | POST | Create report row, fire Inngest event | Supabase (`weekly_reports`), Inngest |
| `/api/summary` | GET | Fetch report by ID (polling) or fetch latest | Supabase (`weekly_reports`) |
| `/api/dashboard/metrics` | GET | Read `dashboard_metrics` (single row) | Supabase |
| `/api/dashboard/blockers` | GET | Read `blocked_items` (ordered by `stale_hours` desc) | Supabase |
| `/api/dashboard/activity` | GET | Read `team_activity` (sortable via query param) | Supabase |
| `/api/inngest` | POST/GET | Inngest serve endpoint, registers all functions | Inngest |

---

## Inngest Functions

### `dashboard-sync`
- **Trigger:** Cron `*/15 * * * *`
- **Composio tools:** `GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY`, `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST`, `LINEAR_LIST_LINEAR_ISSUES`, `LINEAR_LIST_LINEAR_STATES`
- **Steps:** Read config → Fetch GitHub PRs → Fetch Linear issues/states → Aggregate in TypeScript → Write Supabase cache

### `generate-summary`
- **Trigger:** Event `summary/generate`
- **Composio tools:** All of the above + `SLACK_SEARCH_MESSAGES`, `SLACK_FETCH_CONVERSATION_HISTORY`, `LINEAR_GET_CYCLES_BY_TEAM_ID`
- **Steps:** Gather data (Composio direct) → `generateObject()` with Claude → Store in `weekly_reports`

---

## Composio Integration

### `lib/composio.ts`

```typescript
import { Composio } from '@composio/core';
import { VercelProvider } from '@composio/vercel';

export const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY,
  provider: new VercelProvider(),
});

// Agent mode — for chatbot (Claude picks tools)
export async function getChatTools(userId: string) {
  const session = await composio.create(userId);
  return session.tools({
    toolkits: ['GITHUB', 'LINEAR', 'SLACK'],
    actions: [CURATED_TOOL_SLUGS], // exactly 30 tools, 10 per platform
  });
}

// Direct mode — for cron/summary data gathering (no LLM)
export async function executeTool(userId: string, toolSlug: string, params: any) {
  const session = await composio.create(userId);
  return session.execute(toolSlug, params);
}
```

### Two execution modes

| Mode | Used by | How it works |
|---|---|---|
| **Agent** | Chatbot, Summary Step 2 | Claude sees tools, decides what to call. Vercel AI SDK handles the tool call loop. |
| **Direct** | Dashboard cron, Summary Step 1 | TypeScript calls `executeTool()` with explicit slug + params. Composio injects OAuth token and makes the API call. No LLM involved. |

### Tool filtering
Composio has hundreds of tools per platform. Only 30 are loaded (10 per platform) to avoid context bloat (~55K+ tokens for 50 tools) and preserve Claude's selection accuracy.

### Demo user ID
All Composio sessions use a hardcoded `userId: "demo-user"`. In the full MVP this maps to the WorkOS authenticated user ID.

---

## Frontend

### Component rendering model

| Component | Type | Reason |
|---|---|---|
| Dashboard page | Server component | Fetches from Supabase at request time — simplest approach |
| `ChatPanel` | Client component | Uses `useChat()` hook for streaming |
| Summary page | Client component | Needs polling state |

### `ChatPanel`
- Persistent side panel / toggleable overlay, accessible from all pages
- Uses Vercel AI SDK `useChat()` hook
- Sends full conversation history on every request
- Persists to `chat_sessions` after each exchange

### Dashboard components
- **`DeliveryPulse`** — PR + ticket counts with week-over-week trend arrows. Source: `dashboard_metrics`
- **`BlockersList`** — Table of blocked items with identifier, title, owner, reason badge, stale hours, source link. Sorted by `stale_hours` desc. Source: `blocked_items`
- **`TeamActivity`** — Sortable table, one row per engineer: name, open tickets, open PRs, last activity. Source: `team_activity`
- **`SyncStatus`** — "Last updated X min ago" from `dashboard_metrics.synced_at`. Warning state if >20 min old

---

## Key Design Decisions

- **No auth:** No `middleware.ts`, no JWT validation. MVP path: add `middleware.ts` + `withAuth()` wrapper + `user_id`/`org_id` columns. Estimated: 1 day.
- **No RLS:** Service role key bypasses all Supabase RLS. MVP path: add `org_id` to every table + RLS policies.
- **No pgvector:** No embedding pipeline. MVP path: add Inngest embedding function + pgvector columns.
- **Inngest for summary:** Avoids Vercel serverless timeout. Each step retries independently — if Claude fails on Step 2, Step 1's data is not re-fetched.
- **Cache-backed dashboard:** Decouples UI from external API latency/rate limits. Dashboard always loads fast; staleness is visible via `SyncStatus`.
- **Session cleanup:** Chat sessions accumulate indefinitely in demo. MVP path: TTL-based cleanup job.
- **Error handling:** `try/catch` → generic toast in UI. Inngest dashboard handles background job visibility. No Sentry, no retry logic on frontend.

---

## What's Excluded (MVP Addition Path)

| Feature | How to add |
|---|---|
| Auth (WorkOS) | `middleware.ts` + `withAuth()` + user/org tables |
| Onboarding wizard | `(onboarding)/` route group, 4-step flow |
| Settings page | `/settings` reads/writes `team_config` |
| Multi-tenant isolation | `org_id` on every table + Supabase RLS |
| Slack DM / email delivery | Inngest cron + `SLACK_SEND_MESSAGE` or Resend |
| Configurable summary schedule | `summary_schedule` table + cron trigger |
| Integration status badges | `/api/integrations` → check Composio connection status |
| Stripe billing | Stripe SDK + webhook handler + plan enforcement middleware |
| PostHog analytics | PostHog provider in root layout + event tracking |
| Sentry | Sentry SDK + error boundary components |
| Semantic search | Embedding pipeline Inngest fn + pgvector columns |
