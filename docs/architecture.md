# EM Intelligence Platform — Demo Architecture

**Next.js 14 · Vercel · Supabase · Inngest · Composio · Claude Sonnet · Single-user, no auth**

---

## 1. System Overview

The demo is a single Next.js 14 application deployed on Vercel. It has three user-facing features: a dashboard (reads from Supabase), a chatbot (calls Claude with Composio tools), and a weekly summary generator (Inngest step function). There is no authentication — anyone with the URL can access it. There is one user (you), one team, and one set of hardcoded connections to GitHub, Linear, and Slack via Composio.

| Layer             | Technologies                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| **Frontend**      | Next.js App Router, Tailwind CSS, shadcn/ui, Dashboard page, Chatbot panel, Summary view           |
| **API Layer**     | Next.js API Routes: `/api/chat`, `/api/summary`, `/api/dashboard`, `/api/inngest`                  |
| **AI**            | Vercel AI SDK, Claude Sonnet, `streamText()` for chat, `generateObject()` for summary, Zod schemas |
| **Async**         | Inngest: Dashboard sync cron (15 min), Summary generator (on-demand)                               |
| **External APIs** | Composio SDK: GitHub (10 tools), Linear (10 tools), Slack (10 tools)                               |
| **Data**          | Supabase (Postgres): 7 tables, No RLS, No pgvector                                                 |
| **Deploy**        | Vercel: Single deploy, Edge + Serverless, Preview on every PR                                      |

---

## 2. Project Structure

```
src/
├── app/                              ← Next.js App Router
│   ├── (dashboard)/
│   │   ├── page.tsx                  ← Dashboard home: Delivery Pulse + Blockers + Team Activity
│   │   ├── layout.tsx                ← Dashboard shell: nav bar, chatbot panel mount
│   │   └── summary/
│   │       └── page.tsx              ← Weekly summary view with generate button
│   ├── api/
│   │   ├── chat/
│   │   │   └── route.ts             ← POST: chatbot endpoint (streamText + Composio tools)
│   │   ├── summary/
│   │   │   └── route.ts             ← POST: trigger summary, GET: fetch latest report
│   │   ├── dashboard/
│   │   │   ├── metrics/route.ts     ← GET: read dashboard_metrics from Supabase
│   │   │   ├── blockers/route.ts    ← GET: read blocked_items from Supabase
│   │   │   └── activity/route.ts    ← GET: read team_activity from Supabase
│   │   └── inngest/
│   │       └── route.ts             ← Inngest serve endpoint (registers all functions)
│   ├── layout.tsx                    ← Root layout: fonts, Tailwind, global providers
│   └── globals.css                   ← Tailwind base styles
│
├── components/                       ← All React components (frontend only)
│   ├── dashboard/
│   │   ├── DeliveryPulse.tsx         ← PR/ticket counts + trend arrows
│   │   ├── BlockersList.tsx          ← Blocked items table with source links
│   │   ├── TeamActivity.tsx          ← Sortable engineer activity table
│   │   └── SyncStatus.tsx            ← "Last updated X minutes ago" badge
│   ├── chat/
│   │   ├── ChatPanel.tsx             ← Side panel with message list + input
│   │   └── ChatMessage.tsx           ← Single message with source citations
│   ├── summary/
│   │   ├── WeeklyReport.tsx          ← 4-section report display component
│   │   └── GenerateButton.tsx        ← Trigger button with loading state
│   └── ui/                           ← shadcn/ui components
│
├── services/                         ← Business logic (backend only)
│   ├── dashboard.ts                  ← Aggregation logic: count PRs, compute trends
│   ├── blockers.ts                   ← Blocker detection logic
│   ├── summary.ts                    ← Gather data, structure context for Claude
│   └── engineers.ts                  ← Engineer identity resolution
│
├── inngest/                          ← Inngest function definitions (backend only)
│   ├── client.ts                     ← Inngest client initialization
│   ├── dashboard-sync.ts            ← Cron: fetch via Composio → aggregate → write Supabase
│   └── generate-summary.ts          ← Step function: gather → Claude → store
│
├── lib/                              ← Shared utilities and SDK clients
│   ├── composio.ts                   ← Composio SDK init, getChatTools(), executeTool()
│   ├── supabase.ts                   ← Supabase client (server-side, service role key)
│   ├── ai.ts                         ← Vercel AI SDK config, Claude provider, system prompts
│   └── config.ts                     ← Reads team_config + engineers from Supabase, caches in memory
│
├── types/                            ← Shared TypeScript types and Zod schemas
│   ├── schemas.ts                    ← WeeklyReport, DashboardMetrics, ChatMessage, etc.
│   └── database.ts                   ← Types matching Supabase tables
│
└── hooks/                            ← Custom React hooks (frontend only)
    ├── useChat.ts                    ← Chat session management
    └── useDashboard.ts               ← Dashboard data fetching + polling
```

---

## 3. Data Flow — Dashboard

The dashboard never calls external APIs directly. It reads from Supabase cache tables that are refreshed every 15 minutes by an Inngest cron job.

### Dashboard Sync Cron (every 15 minutes)

1. **[Inngest]** Cron fires — `dashboard-sync` function triggers on schedule
2. **[Supabase]** Read config — Fetch `team_config` (repos, team ID, channels, stale threshold) and `engineers` (identity mappings)
3. **[Composio]** Fetch GitHub data — Direct execute: `GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY` for each repo (state: open + closed). `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST` for open PRs to detect staleness.
4. **[Composio]** Fetch Linear data — Direct execute: `LINEAR_LIST_LINEAR_STATES` to find "Blocked" and "Done" state IDs. `LINEAR_LIST_LINEAR_ISSUES` to get all issues for the team.
5. **[TypeScript]** Aggregate — Count merged PRs this week vs last week → compute trend. Count completed tickets this week vs last week → compute trend. Filter blocked tickets (state = Blocked). Filter stale PRs (open, no review activity > threshold). Group open items by engineer using identity mappings.
6. **[Supabase]** Write cache — Upsert `dashboard_metrics` (single row). Delete + insert `blocked_items`. Upsert `team_activity` by engineer_id.

### Dashboard Page Load

1. **[Frontend]** Page renders — Next.js server component loads the dashboard
2. **[API]** Fetch data — Three parallel requests: `GET /api/dashboard/metrics`, `GET /api/dashboard/blockers`, `GET /api/dashboard/activity`
3. **[Supabase]** Read cache — Each API route does a simple SELECT from its table. No joins, no computation.
4. **[Frontend]** Render — `DeliveryPulse` shows counts + trend arrows. `BlockersList` shows items with source links. `TeamActivity` shows sortable engineer table. `SyncStatus` shows "Last updated X minutes ago" from `synced_at`.

---

## 4. Data Flow — Chatbot

The chatbot is a real-time, LLM-driven flow. Claude decides which Composio tools to call based on the user's question. No pre-fetched data, no caching — every answer is live.

### Chatbot Query (e.g. "What's blocked right now?")

1. **[Frontend]** User sends message — `ChatPanel` sends POST to `/api/chat` with message text + session ID + conversation history
2. **[API Route]** Load tools — `/api/chat/route.ts` creates Composio session, fetches the curated 30 tools as Vercel AI SDK tool definitions. Loads system prompt with team context from `team_config`.
3. **[Claude]** Reason + plan — `streamText()` sends messages + tools to Claude Sonnet. Claude reads the question, decides it needs Linear blocked tickets and GitHub stale PRs.
4. **[Claude]** Emit tool calls — Claude emits: `LINEAR_LIST_LINEAR_STATES` (find Blocked state ID) → `LINEAR_LIST_LINEAR_ISSUES` (filter by Blocked) → `GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY` (state: open).
5. **[Composio]** Execute tools — Vercel AI SDK hands each tool call to Composio. Composio injects stored OAuth token, calls the real API, returns results.
6. **[Claude]** Synthesize answer — Claude receives tool results, synthesizes: "There are 3 blocked items: ENG-42 is waiting on the payments team..." with source URLs from tool results.
7. **[Frontend]** Stream response — Tokens stream back to `ChatPanel` via Vercel AI SDK streaming protocol. User sees text appearing in real-time with clickable source links.
8. **[Supabase]** Persist session — After response completes, the full conversation (user message + assistant response) is appended to `chat_sessions.messages` JSONB array.

> **Session context retention:** When the user sends a follow-up question like "Who owns the first one?", the full conversation history is sent to Claude again. Claude sees its previous answer and resolves the reference. The session ID is stored in React state on the client and passed with each request. If the user refreshes, the session can be reloaded from Supabase.

---

## 5. Data Flow — Weekly Summary

The weekly summary is a hybrid: data gathering uses Composio directly (no LLM), then Claude synthesizes the report. It runs as an Inngest multi-step function triggered by a button click.

### Weekly Summary Generation

1. **[Frontend]** User clicks "Generate Weekly Summary" — POST to `/api/summary`.
2. **[API Route]** Create report row + trigger Inngest — Inserts a row into `weekly_reports` with status='generating'. Sends Inngest event `summary/generate` with the report ID.
3. **[Frontend]** Poll for completion — Frontend polls `GET /api/summary?id={reportId}` every 2-3 seconds, checking the status field.
4. **[Inngest Step 1]** Gather data (no LLM) — Direct Composio execution: merged PRs this week, completed tickets, blocked tickets, stale PRs, open items by engineer. Also: `SLACK_SEARCH_MESSAGES` for relevant discussions (keywords: "blocked", "delayed", "risk", team/project names).
5. **[Inngest Step 2]** Synthesize report (Claude) — All gathered data is packaged as context. `generateObject()` with Claude Sonnet + `WeeklyReport` Zod schema. Claude returns typed JSON with 4 sections: whatShipped, whatsBlocked, keyRisks, nextPriorities.
6. **[Inngest Step 3]** Store result — Update `weekly_reports` row: set `report_data` = Claude's output, `status` = 'completed', `generation_time_ms` = elapsed time. If any step fails, set `status` = 'failed' + `error_message`.
7. **[Frontend]** Render report — Poll detects status='completed'. Fetches report_data. `WeeklyReport` component renders the 4 sections with source links.

> **Why Inngest instead of a direct API call?** The summary takes 15-30 seconds (multiple Composio calls + Claude generation). Vercel serverless functions have a timeout. Inngest step functions each get their own timeout and retry. If Claude fails on Step 2, Inngest retries from Step 2 without re-fetching all the data from Step 1. The Inngest dashboard shows exactly which step ran, how long it took, and what it returned.

---

## 6. API Routes

| Route                     | Method   | Purpose                                                                                  | Touches                                    |
| ------------------------- | -------- | ---------------------------------------------------------------------------------------- | ------------------------------------------ |
| `/api/chat`               | POST     | Chatbot: receives message + session ID, streams Claude response with Composio tool calls | Composio, Claude, Supabase (chat_sessions) |
| `/api/summary`            | POST     | Trigger summary generation: creates report row, fires Inngest event                      | Supabase (weekly_reports), Inngest         |
| `/api/summary`            | GET      | Fetch report by ID (polling for completion) or fetch latest report                       | Supabase (weekly_reports)                  |
| `/api/dashboard/metrics`  | GET      | Read dashboard_metrics (single row)                                                      | Supabase                                   |
| `/api/dashboard/blockers` | GET      | Read blocked_items (list, ordered by stale_hours desc)                                   | Supabase                                   |
| `/api/dashboard/activity` | GET      | Read team_activity (list, sortable by column via query param)                            | Supabase                                   |
| `/api/inngest`            | POST/GET | Inngest serve endpoint — registers and exposes all Inngest functions                     | Inngest                                    |

---

## 7. Inngest Functions

| Function           | Event / Trigger           | Steps                                                                                                                                                                    | Composio Tools Used                                                                                                                     |
| ------------------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `dashboard-sync`   | Cron: `*/15 * * * *`      | 1. Read config from Supabase → 2. Fetch GitHub PRs (per repo) → 3. Fetch Linear issues + states → 4. Aggregate metrics in TypeScript → 5. Write to Supabase cache tables | GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY, GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST, LINEAR_LIST_LINEAR_ISSUES, LINEAR_LIST_LINEAR_STATES |
| `generate-summary` | Event: `summary/generate` | 1. Gather data via Composio (PRs, tickets, Slack threads) → 2. Call Claude generateObject() with WeeklyReport Zod schema → 3. Store result in weekly_reports table       | All tools from dashboard-sync + SLACK_SEARCH_MESSAGES, SLACK_FETCH_CONVERSATION_HISTORY, LINEAR_GET_CYCLES_BY_TEAM_ID                   |

---

## 8. Composio Integration Architecture

### 8.1 Initialization

A single `lib/composio.ts` file initializes the Composio SDK and exports two helpers:

```typescript
// lib/composio.ts
import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";

export const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY,
  provider: new VercelProvider(),
});

// For chatbot: returns 30 curated tools as Vercel AI SDK tool definitions
export async function getChatTools(userId: string) {
  const session = await composio.create(userId);
  return session.tools({
    toolkits: ["GITHUB", "LINEAR", "SLACK"],
    actions: [CURATED_TOOL_SLUGS],
  });
}

// For dashboard cron: direct execution without LLM
export async function executeTool(
  userId: string,
  toolSlug: string,
  params: any,
) {
  const session = await composio.create(userId);
  return session.execute(toolSlug, params);
}
```

### 8.2 Tool Filtering Strategy

Composio offers hundreds of tools per platform. Loading all of them into Claude's context wastes tokens (~55K+ tokens for 50 tools per Anthropic's testing) and degrades selection accuracy. The demo filters to exactly 30 tools (10 per platform) as defined in the tech stack document. These are loaded once per `/api/chat` request and passed to `streamText()`.

### 8.3 Two Execution Modes

**Agent mode** (chatbot + summary Step 2): Claude sees the tools, decides which to call. The Vercel AI SDK handles the tool call loop — Claude emits a tool call, the SDK passes it to Composio, Composio returns the result, the SDK feeds it back to Claude, Claude either calls another tool or synthesizes its final answer.

**Direct mode** (dashboard cron + summary Step 1): Your TypeScript code calls `executeTool()` with an explicit tool slug and parameters. No LLM involved. Composio just handles the OAuth token injection and API call. This is functionally equivalent to Nango's proxy — an authenticated HTTP request to the underlying API.

---

## 9. Frontend Architecture

### 9.1 Pages

There is one page group: `(dashboard)`. No auth pages, no onboarding, no settings.

| Route              | Component           | Data Source                  | Interactivity                                    |
| ------------------ | ------------------- | ---------------------------- | ------------------------------------------------ |
| `/`                | Dashboard home      | 3 API calls → Supabase cache | Sortable table, clickable source links           |
| `/summary`         | Weekly summary view | GET /api/summary             | "Generate" button, polling for completion        |
| Panel on all pages | Chatbot side panel  | POST /api/chat (streaming)   | Text input, streaming response, source citations |

### 9.2 Chatbot Panel

The chatbot panel is a persistent side panel (or toggleable overlay) accessible from any page. It maintains its own React state for conversation history. On each message send, it POSTs the full history to `/api/chat` and receives a streaming response via the Vercel AI SDK's `useChat()` hook. After the response completes, both the user message and assistant response are persisted to Supabase's `chat_sessions` table.

### 9.3 Dashboard Components

**DeliveryPulse:** Two metric cards showing PR count and ticket count, each with a trend arrow (up/down/flat) comparing this week to last week. Reads from `dashboard_metrics`.

**BlockersList:** A table of blocked items. Each row shows: identifier (e.g. "ENG-42"), title, owner name, blocked reason badge, stale hours, and a clickable link to the source. Reads from `blocked_items`. Sorted by stale_hours descending (most urgent first).

**TeamActivity:** A sortable table with one row per engineer. Columns: name, open tickets, open PRs, last activity timestamp, last activity source. Sortable by clicking column headers. Reads from `team_activity`.

**SyncStatus:** A small badge showing "Last updated X minutes ago" computed from `dashboard_metrics.synced_at`. If data is older than 20 minutes, shows a warning state.

---

## 10. Environment Variables

```
# .env.local

# Composio
COMPOSIO_API_KEY=                  # Composio API key from platform.composio.dev
COMPOSIO_CONNECTION_ID=            # Connection ID for your linked GitHub/Linear/Slack accounts

# Claude
ANTHROPIC_API_KEY=                 # Claude API key from console.anthropic.com

# Supabase
NEXT_PUBLIC_SUPABASE_URL=          # Supabase project URL
SUPABASE_SERVICE_ROLE_KEY=         # Supabase service role key (server-side only)

# Inngest (auto-configured via Vercel integration)
INNGEST_EVENT_KEY=                 # Inngest event key
INNGEST_SIGNING_KEY=               # Inngest signing key
```

That's it. Seven environment variables. No WorkOS keys, no Stripe keys, no Nango keys, no OpenAI keys, no Slack/GitHub/Linear OAuth secrets (those live in Composio).

---

## 11. Key Architecture Decisions

### 11.1 No Auth Layer

There is no authentication. No middleware.ts. No JWT validation. Every API route is open. The demo is shown on your own screen to an EM — if someone finds the preview URL, the worst they see is your team's dashboard. For the MVP, adding WorkOS is a one-day task: add middleware.ts, wrap API routes with `withAuth()`, and add user_id/org_id columns to every table.

### 11.2 Server Components vs Client Components

The dashboard page can be a server component that fetches data at request time from Supabase (simplest). The chatbot panel must be a client component because it uses `useChat()` for streaming. The summary page is a client component because it needs polling state. Keep it simple — don't over-optimize rendering for a demo.

### 11.3 No Middleware, No Wrappers

In the full MVP, every API route is wrapped with `withAuth(handler)` that validates the JWT and injects user/org context. For the demo, API routes are bare functions. No validation beyond basic Zod parsing on request bodies. No rate limiting. No error boundaries beyond try/catch.

### 11.4 Single Composio User

Composio sessions are created with a user ID. For the demo, this is a hardcoded string (e.g. `"demo-user"`). All Composio tool calls go through the same connection — your personal GitHub, Linear, and Slack OAuth tokens. In the full MVP, this user ID maps to the authenticated user's ID from WorkOS.

### 11.5 Chat Session Strategy

New session created on first message. Session ID stored in React state (URL param or component state). Messages persisted to Supabase after each exchange. On page refresh, client checks for active session ID and reloads history. For the demo, sessions are never cleaned up — they accumulate in the database. Fine for a demo; add TTL-based cleanup for production.

### 11.6 Error Handling Philosophy

For the demo: catch errors, log to console, show a generic "Something went wrong" toast in the UI. No Sentry, no structured error tracking, no retry logic on the frontend. The Inngest dashboard provides retry visibility for background jobs. If a Composio tool call fails (rate limit, auth expired), the chatbot says "I couldn't retrieve that data right now" and the dashboard shows stale data with an old synced_at timestamp.

---

## 12. What's NOT in This Architecture

Deliberately excluded for the demo — each is a straightforward addition for the MVP:

| Excluded                      | MVP Addition Path                                                  |
| ----------------------------- | ------------------------------------------------------------------ |
| Authentication (WorkOS)       | Add middleware.ts + withAuth wrapper + user/org tables             |
| Onboarding wizard             | Add (onboarding)/ route group with 4-step flow                     |
| Settings page                 | Add /settings page that reads/writes team_config                   |
| Multi-tenant isolation        | Add org_id to every table + Supabase RLS policies                  |
| Slack DM / email delivery     | Add Inngest cron schedule + SLACK_SEND_MESSAGE or Resend           |
| Configurable summary schedule | Add summary_schedule table + cron trigger                          |
| Integration status badges     | Add /api/integrations route that checks Composio connection status |
| Stripe billing                | Add Stripe SDK + webhook handler + plan enforcement middleware     |
| PostHog analytics             | Add PostHog provider in root layout + event tracking calls         |
| Sentry error monitoring       | Add Sentry SDK + error boundary components                         |
| Semantic search (pgvector)    | Add embedding pipeline Inngest function + pgvector columns         |
