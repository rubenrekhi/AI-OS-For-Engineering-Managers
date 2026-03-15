# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start development server (Next.js)
npm run build    # Production build
npm run lint     # ESLint
```

There are no test commands configured yet.

## Architecture Overview

**Sevino** is a Next.js 16 Engineering Manager Intelligence Platform — a dashboard + AI chatbot that aggregates GitHub, Linear, and Slack data to surface team metrics, blockers, and weekly reports.

**Tech Stack:**
- Next.js 16 App Router, React 19, TypeScript
- TailwindCSS v4, shadcn/ui components
- Supabase (Postgres) as the database
- Composio SDK for GitHub/Linear/Slack OAuth + tool execution
- Anthropic Claude via `@ai-sdk/anthropic` for AI features
- Inngest for background cron jobs
- Recharts for data visualization
- React Compiler enabled (`reactCompiler: true` in next.config.ts)

**Path alias:** `@/*` → `./src/*`

## Data Flow

```
Background Jobs (Inngest crons)
  └─► Composio Direct API (GitHub/Linear/Slack)
        └─► Aggregate & write to Supabase tables

Dashboard UI
  └─► /api/dashboard/* → SELECT from Supabase

Chat UI
  └─► /api/chat → streamText() with Claude + Composio agent tools
```

There are two Composio usage modes:
- **Agent mode** (`Composio.getTools()`): used in `/api/chat` — Claude picks and calls tools
- **Direct mode** (specific action calls): used in Inngest crons for deterministic data sync

## Key Directories

- `src/app/` — Next.js App Router pages and API routes
  - `src/app/dashboard/` — main dashboard with sidebar layout
  - `src/app/api/dashboard/` — metrics, blockers, activity endpoints (read from Supabase)
  - `src/app/api/chat/` — AI chatbot endpoint (TODO)
  - `src/app/api/summary/` — summary generation endpoint (TODO)
- `src/components/` — UI components; `components/ui/` holds shadcn primitives
- `src/lib/` — infrastructure: `supabase.ts` (server client), `composio.ts` (TODO), `ai.ts` (TODO), `config.ts` (team config caching)
- `src/services/` — business logic layer (all TODO); consumed by API routes
- `src/inngest/` — async cron job definitions (`dashboard-sync.ts` every 15 min, `generate-summary.ts` weekly — both TODO)
- `src/types/database.ts` — TypeScript interfaces for all Supabase tables

## Supabase Tables

`TeamConfig`, `Engineer`, `DashboardMetrics`, `BlockedItem`, `TeamActivity`, `WeeklyReport`, `ChatSession`

The Supabase client in `src/lib/supabase.ts` uses the **service role key** (server-side only — never expose to the client).

## Environment Variables

Required in `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
COMPOSIO_API_KEY=
ANTHROPIC_API_KEY=
```

## Implementation Status

The frontend UI and Supabase layer are complete. The following remain TODO:
- `src/lib/composio.ts` — Composio client initialization
- `src/lib/ai.ts` — Anthropic/Claude provider setup
- `src/services/` — all service files (dashboard, blockers, summary, engineers)
- `src/inngest/` — all cron job implementations
- `src/app/api/chat/route.ts` — chatbot API
- `src/types/schemas.ts` — Zod validation schemas

See `docs/backend_implementation_plan.md` for the phase-by-phase implementation roadmap (Phases 2–5), including full code patterns for `composio.ts`, `dashboard-sync.ts`, and `generate-summary.ts`.
