# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start development server (Next.js)
npm run build    # Production build
npm run lint     # ESLint
```

For Inngest background jobs to run locally, the Inngest Dev Server must also be running alongside `npm run dev`. There are no test commands configured.

## Architecture Overview

**Sevino** is a Next.js 16 Engineering Manager Intelligence Platform — a dashboard + AI chatbot that aggregates GitHub, Linear, and Slack data to surface team metrics, blockers, and weekly reports.

**Tech Stack:**
- Next.js 16 App Router, React 19, TypeScript
- TailwindCSS v4, shadcn/ui components
- Supabase (Postgres) as the database
- Composio SDK for GitHub/Linear/Slack OAuth + tool execution
- Anthropic Claude via `@ai-sdk/anthropic` for AI features (model: `claude-sonnet-4-6`, set in `src/lib/ai.ts`)
- Inngest for background cron jobs (`/api/inngest` serves as the webhook endpoint)
- Recharts for data visualization
- React Compiler enabled (`reactCompiler: true` in next.config.ts)

**Path alias:** `@/*` → `./src/*`

## Data Flow

```
Background Jobs (Inngest crons)
  └─► Composio Direct API (GitHub/Linear/Slack)
        └─► services/ (business logic)
              └─► repositories/ (DB writes to Supabase)

Dashboard UI
  └─► /api/dashboard/* → repositories/ → SELECT from Supabase

Chat UI
  └─► /api/chat → streamText() with Claude + Composio agent tools
```

There are two Composio usage modes:
- **Agent mode** (`getChatTools(entityId)`): used in `/api/chat` — Claude picks and calls tools from a curated list in `src/lib/composio.ts`
- **Direct mode** (`executeTool(slug, params, entityId)`): typed wrapper used in Inngest crons for deterministic data sync

The `entityId` is `TeamConfig.composio_connection_id` (loaded from Supabase).

## Key Directories

- `src/app/` — Next.js App Router pages and API routes
  - `src/app/dashboard/` — main dashboard with sidebar layout
  - `src/app/api/dashboard/` — metrics, blockers, activity endpoints (read from Supabase)
  - `src/app/api/chat/` — AI chatbot endpoint (streaming, sessions persisted to Supabase)
  - `src/app/api/summary/` — triggers weekly report generation via Inngest event
  - `src/app/api/inngest/` — Inngest webhook handler (serves `dashboardSync` and `generateSummary`)
- `src/components/` — UI components; `components/ui/` holds shadcn primitives
- `src/lib/` — infrastructure singletons: `supabase.ts`, `composio.ts`, `ai.ts`, `config.ts`
- `src/repositories/` — thin Supabase query layer (one file per table); consumed by services and API routes
- `src/services/` — business logic: `dashboard.ts` (metrics aggregation), `blockers.ts` (detection), `blockerValidation.ts` (AI dedup), `summary.ts` (report prompts), `engineers.ts` (identity resolution)
- `src/inngest/` — cron job implementations: `dashboard-sync.ts` (every 15 min), `generate-summary.ts` (on-demand)
- `src/types/` — `database.ts` (Supabase table interfaces), `schemas.ts` (Zod schemas for API I/O)
- `src/utils/` — `dates.ts` (week boundary helpers; weeks always run Mon 00:00 UTC → Sun 23:59 UTC)

## Blocker Detection Pipeline

`dashboard-sync.ts` detects blockers via three sources, each producing candidates tagged with a `_detectionMethod`:

1. **Stale PRs** (`stale_pr`) — open PRs with no review/push activity beyond `TeamConfig.stale_pr_hours`
2. **Linear tickets** — four signals in priority order: `relation` (blocking relation), `state` (state name matches "blocked"), `label`, `description` (regex match on issue body)
3. **Slack messages** (`slack`) — free-text search in `TeamConfig.slack_channel_ids`

After detection, `blockerValidation.ts` runs two Claude passes:
- `validateBlockersWithAI` — filters false positives in free-text candidates (description/slack) via single batched call; explicit signals (relation/state/label/stale_pr) are trusted and bypass AI
- `deduplicateBlockers` + `semanticDeduplicateBlockers` — merges Slack entries that reference the same Linear/GitHub item
- `summarizeBlockers` — generates `ai_title` and `description` for each blocker via batched Claude call

## Supabase Tables

`TeamConfig`, `Engineer`, `DashboardMetrics`, `BlockedItem`, `TeamActivity`, `WeeklyReport`, `ChatSession`, `UserPreferences`

The Supabase client in `src/lib/supabase.ts` uses the **service role key** (server-side only).

## Environment Variables

Required in `.env.local` (see `.env.template` for full descriptions):
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
COMPOSIO_API_KEY=
ANTHROPIC_API_KEY=
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
```

## Commit Message Convention

Format: `<type>(<scope>): <short imperative summary>`

Allowed types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`

Scope is optional (1–3 words, snake_case). Summary must start with a verb and stay under 72 chars. Reference Linear tickets (`Refs: SEV-X`) in the commit body, not the summary. See `.github/COMMIT_MESSAGE_TEMPLATE.md` for full guidelines and examples.
