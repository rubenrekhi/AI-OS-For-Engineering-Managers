# EM Intelligence Platform — Database Schema

> **Database:** Supabase (Postgres) · 8 tables · No auth, no RLS, no embeddings, no pgvector
> **Demo assumption:** Single implicit user, single team, no multi-tenant isolation.
> **MVP path:** Add `org_id` to every table + RLS policies to enable multi-tenancy.

---

## Table Summary

| Table | Category | Purpose | Written By |
|---|---|---|---|
| `team_config` | Config | Linear team, GitHub repos, Slack channels, stale PR threshold | Seed script |
| `engineers` | Config | Unified identity: display name + GitHub + Linear + Slack IDs | Seed script |
| `dashboard_metrics` | Cache | PR/ticket counts, trends (up/down/flat), last sync time | Inngest cron (15 min) |
| `blocked_items` | Cache | Blocked tickets, stale PRs, and Slack signals with owner, link, AI summary | Inngest cron (15 min) |
| `team_activity` | Cache | Per-engineer: open tickets, open PRs, last activity | Inngest cron (15 min) |
| `engineer_daily_activity` | Cache | Per-engineer daily activity score (0.0–1.0) for the current week | Inngest cron (15 min) |
| `weekly_reports` | AI Output | Generated 4-section summary JSON from Claude | Inngest summary fn |
| `chat_sessions` | Chat | Conversation history for chatbot context retention | `/api/chat` route |

---

## 1. Configuration Tables

Seeded once during setup. Rarely modified. Used by the Inngest cron and chatbot agent to determine scope.

### `team_config`

Single row. Defines what repos, team, and channels to monitor.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` |
| `linear_team_id` | text | NO | Linear team UUID — the single team being tracked |
| `linear_team_name` | text | YES | Human-readable name (e.g. `"Engineering"`) |
| `github_org` | text | NO | GitHub org or user (e.g. `"acme-corp"`) |
| `github_repos` | text[] | NO | Array of repo names (e.g. `{"api", "web", "mobile"}`) |
| `slack_channel_ids` | text[] | NO | Array of Slack channel IDs (e.g. `{"C04ABC123"}`) |
| `stale_pr_hours` | integer | NO | Hours before a PR is flagged stale. Default: `48` |
| `composio_connection_id` | text | YES | Composio connection ID for linked accounts |
| `created_at` | timestamptz | NO | `now()` |
| `updated_at` | timestamptz | NO | `now()` |

### `engineers`

Unified engineer identity table. Solves the cross-system identity mapping problem — resolves `"sarahchen"` (GitHub) → `"Sarah Chen"` (display) → `"U04ABC123"` (Slack).

Seeded manually for demo. In the full MVP, populated during onboarding when the EM confirms mappings.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` |
| `display_name` | text | NO | Name shown in dashboard (e.g. `"Sarah Chen"`) |
| `github_username` | text | YES | GitHub username (e.g. `"sarahchen"`) |
| `linear_user_id` | text | YES | Linear user UUID |
| `linear_display_name` | text | YES | Name as it appears in Linear |
| `slack_user_id` | text | YES | Slack member ID (e.g. `"U04ABC123"`) |
| `slack_display_name` | text | YES | Handle as it appears in Slack |
| `email` | text | YES | For cross-referencing when names differ |
| `is_active` | boolean | NO | Whether on the team currently. Default: `true` |
| `created_at` | timestamptz | NO | `now()` |

**Indexes:** Partial unique indexes on `github_username`, `linear_user_id`, `slack_user_id` (each `WHERE NOT NULL`) — prevents duplicate mappings.

---

## 2. Dashboard Cache Tables

Written by the Inngest cron every 15 minutes. Read by `/api/dashboard/*` routes. The dashboard frontend **never** calls GitHub, Linear, or Slack directly.

**Cache refresh strategy:**
- `dashboard_metrics` → single row, upserted each cycle
- `blocked_items` → entire table deleted and re-inserted each cycle
- `team_activity` → upserted per engineer via unique index on `engineer_id`
- `engineer_daily_activity` → upserted per engineer per date via unique index on `(engineer_id, date)`

The `synced_at` column on each table drives the "Last updated X minutes ago" display in `SyncStatus`.

### `dashboard_metrics`

Aggregate delivery pulse numbers. Single row.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` |
| `prs_merged_this_week` | integer | NO | GitHub PRs merged in current week (Mon–Sun) |
| `prs_merged_last_week` | integer | NO | PRs merged previous week (used for trend calc) |
| `pr_trend` | text | NO | `'up'` \| `'down'` \| `'flat'` — CHECK constraint |
| `tickets_completed_this_week` | integer | NO | Linear tickets moved to Done this week |
| `tickets_completed_last_week` | integer | NO | Tickets completed previous week |
| `ticket_trend` | text | NO | `'up'` \| `'down'` \| `'flat'` — CHECK constraint |
| `blocked_count` | integer | NO | Total blocked items (tickets + stale PRs + Slack) |
| `upcoming_tickets_count` | integer | NO | Issue count in the next upcoming Linear cycle |
| `upcoming_story_points` | integer | NO | Total story point estimates for the next cycle |
| `synced_at` | timestamptz | NO | When cron last refreshed this row |

### `blocked_items`

Blocked Linear tickets, stale GitHub PRs, and Slack blocker signals. Fully deleted and re-inserted each cron cycle.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` |
| `source` | text | NO | `'linear'` \| `'github'` \| `'slack'` — CHECK constraint |
| `source_id` | text | NO | External ID: Linear issue UUID, GitHub PR number (as string), or Slack message `ts` |
| `title` | text | NO | Raw ticket/PR title or Slack message text (truncated to 120 chars) |
| `identifier` | text | YES | Human-readable ID: `"SEV-16"`, `"#9"`, `"#channel-name"`, or `"slack"` |
| `owner_name` | text | YES | Display name of assignee/author (resolved from `engineers`) |
| `engineer_id` | uuid FK | YES | `→ engineers.id`. Nullable if engineer not yet mapped. |
| `source_url` | text | NO | Direct link to the Linear ticket, GitHub PR, or Slack message permalink |
| `blocked_reason` | text | YES | `'blocked_status'` \| `'stale_review'` \| `'low_activity'` — CHECK constraint |
| `last_activity_at` | timestamptz | YES | When item last had activity (comment, commit, status change, Slack ts) |
| `slack_context` | text | YES | Merged Slack message text(s) attached during deduplication (multiple joined with ` \| `) |
| `ai_title` | text | YES | Claude-generated short title, max 60 chars, prefixed with identifier |
| `description` | text | YES | Claude-generated one-sentence explanation, max 160 chars |
| `synced_at` | timestamptz | NO | When cron wrote this row |

> **Note:** `stale_hours` is NOT a stored column. It is computed at read time by `getBlockedItems()` in `src/repositories/blockers.ts` as `floor((now - last_activity_at) / 3_600_000)` and appended to each row before returning.

**Index:** `idx_blocked_source` on `source`.

### `team_activity`

Per-engineer snapshot of open work. One row per engineer, upserted each cycle.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` |
| `engineer_id` | uuid FK | NO | `→ engineers.id` |
| `display_name` | text | NO | Denormalized — avoids join on dashboard reads |
| `open_tickets` | integer | NO | Open Linear tickets assigned to this engineer |
| `open_prs` | integer | NO | Open GitHub PRs authored by this engineer |
| `last_activity_at` | timestamptz | YES | Most recent activity across all systems |
| `last_activity_source` | text | YES | `'linear'` \| `'github'` \| `'slack'` — CHECK constraint |
| `synced_at` | timestamptz | NO | When cron wrote this row |

**Index:** Unique on `engineer_id` (`idx_team_activity_engineer`) — enables upsert.

### `engineer_daily_activity`

Per-engineer daily activity score for each weekday. One row per engineer per date, upserted each cycle.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` |
| `engineer_id` | uuid FK | NO | `→ engineers.id` |
| `date` | date | NO | UTC calendar date (`"YYYY-MM-DD"`) |
| `score` | numeric(3,2) | NO | Activity score `0.0–1.0`. CHECK: `score >= 0 AND score <= 1`. Default: `0` |
| `synced_at` | timestamptz | NO | When cron last wrote this row. Default: `now()` |

**Constraint:** `UNIQUE (engineer_id, date)` — enforces one row per engineer per day; also the conflict target for upserts.

**Index:** `idx_daily_activity_engineer` on `engineer_id`.

---

## 3. AI Output Tables

### `weekly_reports`

One row per generated report. Created when user clicks "Generate Weekly Summary". `report_data` stores the exact output of Claude's `generateObject()` call.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` — also used as the report ID for polling |
| `report_data` | jsonb | NO | Full `WeeklyReport` object (see schema below). Default: `'{}'` |
| `reporting_period_start` | date | NO | Start of reporting period (Monday) |
| `reporting_period_end` | date | NO | End of reporting period (Sunday) |
| `model_used` | text | YES | LLM model string (e.g. `"claude-sonnet-4-5-20250514"`) |
| `generation_time_ms` | integer | YES | Total generation duration in ms |
| `status` | text | NO | `'generating'` \| `'completed'` \| `'failed'` — CHECK constraint. Default: `'generating'` |
| `error_message` | text | YES | Error details when `status = 'failed'` |
| `created_at` | timestamptz | NO | When generation was triggered. `now()` |

**Index:** `idx_reports_created` on `created_at DESC` — for fetching latest report.

#### `report_data` JSONB Shape

This is the Zod schema (`WeeklyReport`) that `generateObject()` is called with:

```typescript
{
  whatShipped: [
    {
      title: string,
      owner: string,
      sourceUrl: string,
      type: "pr" | "ticket"
    }
  ],
  whatsBlocked: [
    {
      title: string,
      owner: string,
      reason: string,
      sourceUrl: string,
      staleHours?: number
    }
  ],
  keyRisks: [
    {
      description: string,
      evidence: string,
      severity: "high" | "medium" | "low"
    }
  ],
  nextPriorities: [
    {
      title: string,
      rationale: string,
      sourceUrl?: string
    }
  ]
}
```

---

## 4. Chat Tables

### `chat_sessions`

One row per conversation thread. Messages stored as a JSONB array so the entire history is loaded in a single read and sent to Claude as context.

| Column | Type | Null | Description |
|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` — also the session ID stored in React state |
| `title` | text | YES | First user message text, truncated to 80 chars. Used for sidebar display. |
| `messages` | jsonb | NO | Array of message objects (see shape below). Default: `'[]'` |
| `message_count` | integer | NO | Length of `messages` array. Default: `0` |
| `created_at` | timestamptz | NO | Session start time. `now()` |
| `updated_at` | timestamptz | NO | Last message timestamp. `now()` |

**Index:** `idx_chat_updated` on `updated_at DESC`.

#### `messages` JSONB Shape

```typescript
Array<{
  role: "user" | "assistant",
  content: string,
  toolCalls?: object[],   // tool invocations Claude made
  sources?: string[]      // source URLs cited in the response
}>
```

**Why JSONB array instead of a messages table:** Entire history is always read and written together. A separate table would require a `SELECT ... ORDER BY` on every message send. JSONB array is one read, one append. Fine for demo-scale sessions.

---

## 5. SQL Migration

```sql
-- ============================================
-- EM Intelligence Platform - Demo Schema
-- Supabase (Postgres) - 8 tables - No RLS
-- ============================================

-- 1. Configuration: team scope and settings
CREATE TABLE team_config (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  linear_team_id         text NOT NULL,
  linear_team_name       text,
  github_org             text NOT NULL,
  github_repos           text[] NOT NULL,
  slack_channel_ids      text[] NOT NULL,
  stale_pr_hours         integer NOT NULL DEFAULT 48,
  composio_connection_id text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

-- 2. Configuration: unified engineer identities
CREATE TABLE engineers (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name        text NOT NULL,
  github_username     text,
  linear_user_id      text,
  linear_display_name text,
  slack_user_id       text,
  slack_display_name  text,
  email               text,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_engineers_github
  ON engineers(github_username) WHERE github_username IS NOT NULL;
CREATE UNIQUE INDEX idx_engineers_linear
  ON engineers(linear_user_id) WHERE linear_user_id IS NOT NULL;
CREATE UNIQUE INDEX idx_engineers_slack
  ON engineers(slack_user_id) WHERE slack_user_id IS NOT NULL;

-- 3. Dashboard cache: aggregate delivery metrics
CREATE TABLE dashboard_metrics (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prs_merged_this_week        integer NOT NULL DEFAULT 0,
  prs_merged_last_week        integer NOT NULL DEFAULT 0,
  pr_trend                    text NOT NULL DEFAULT 'flat',
  tickets_completed_this_week integer NOT NULL DEFAULT 0,
  tickets_completed_last_week integer NOT NULL DEFAULT 0,
  ticket_trend                text NOT NULL DEFAULT 'flat',
  blocked_count               integer NOT NULL DEFAULT 0,
  upcoming_tickets_count      integer NOT NULL DEFAULT 0,
  upcoming_story_points       integer NOT NULL DEFAULT 0,
  synced_at                   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE dashboard_metrics
  ADD CONSTRAINT chk_pr_trend     CHECK (pr_trend IN ('up','down','flat')),
  ADD CONSTRAINT chk_ticket_trend CHECK (ticket_trend IN ('up','down','flat'));

-- 4. Dashboard cache: blocked items list
CREATE TABLE blocked_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source           text NOT NULL,
  source_id        text NOT NULL,
  title            text NOT NULL,
  identifier       text,
  owner_name       text,
  engineer_id      uuid REFERENCES engineers(id),
  source_url       text NOT NULL,
  blocked_reason   text,
  last_activity_at timestamptz,
  slack_context    text,
  ai_title         text,
  description      text,
  synced_at        timestamptz NOT NULL DEFAULT now()
  -- Note: stale_hours is NOT stored; computed at read time in getBlockedItems()
);

ALTER TABLE blocked_items
  ADD CONSTRAINT chk_source CHECK (source IN ('linear','github','slack')),
  ADD CONSTRAINT chk_reason CHECK (
    blocked_reason IN ('blocked_status','stale_review','low_activity')
  );
CREATE INDEX idx_blocked_source ON blocked_items(source);

-- 5. Dashboard cache: per-engineer activity
CREATE TABLE team_activity (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  engineer_id          uuid NOT NULL REFERENCES engineers(id),
  display_name         text NOT NULL,
  open_tickets         integer NOT NULL DEFAULT 0,
  open_prs             integer NOT NULL DEFAULT 0,
  last_activity_at     timestamptz,
  last_activity_source text,
  synced_at            timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE team_activity
  ADD CONSTRAINT chk_activity_source CHECK (
    last_activity_source IN ('linear','github','slack')
  );
CREATE UNIQUE INDEX idx_team_activity_engineer ON team_activity(engineer_id);

-- 5b. Dashboard cache: per-engineer daily activity scores
CREATE TABLE engineer_daily_activity (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  engineer_id uuid NOT NULL REFERENCES engineers(id),
  date        date NOT NULL,
  score       numeric(3,2) NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 1),
  synced_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (engineer_id, date)
);
CREATE INDEX idx_daily_activity_engineer ON engineer_daily_activity(engineer_id);

-- 6. AI output: weekly reports
CREATE TABLE weekly_reports (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_data            jsonb NOT NULL DEFAULT '{}'::jsonb,
  reporting_period_start date NOT NULL,
  reporting_period_end   date NOT NULL,
  model_used             text,
  generation_time_ms     integer,
  status                 text NOT NULL DEFAULT 'generating',
  error_message          text,
  created_at             timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE weekly_reports
  ADD CONSTRAINT chk_status CHECK (status IN ('generating','completed','failed'));
CREATE INDEX idx_reports_created ON weekly_reports(created_at DESC);

-- 7. Chat: conversation sessions
CREATE TABLE chat_sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title         text,
  messages      jsonb NOT NULL DEFAULT '[]'::jsonb,
  message_count integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_updated ON chat_sessions(updated_at DESC);

-- Seed: initial dashboard_metrics row (cron upserts this row going forward)
INSERT INTO dashboard_metrics (
  prs_merged_this_week, prs_merged_last_week, pr_trend,
  tickets_completed_this_week, tickets_completed_last_week, ticket_trend,
  blocked_count, upcoming_tickets_count, upcoming_story_points
) VALUES (0, 0, 'flat', 0, 0, 'flat', 0, 0, 0);
```

---

## 6. Read/Write Patterns

| Table | Reads | Writes |
|---|---|---|
| `team_config` | Inngest cron (every 15 min), `/api/chat` (system prompt) | Seed script only |
| `engineers` | Inngest cron (identity resolution), chatbot | Seed script only |
| `dashboard_metrics` | `GET /api/dashboard/metrics` | Inngest cron — upsert (single row) |
| `blocked_items` | `GET /api/dashboard/blockers` | Inngest cron — DELETE all + INSERT fresh |
| `team_activity` | `GET /api/dashboard/activity` | Inngest cron — upsert by `engineer_id` |
| `engineer_daily_activity` | `GET /api/dashboard/engineer-activity` | Inngest cron — upsert by `(engineer_id, date)` |
| `weekly_reports` | `GET /api/summary` (polling) | `POST /api/summary` (insert), Inngest summary fn (update) |
| `chat_sessions` | `GET /api/chat` (load history) | `POST /api/chat` (append messages) |

---

## 7. What's NOT in This Schema

Deliberately excluded from the demo. Each has a clear MVP addition path.

| Excluded | MVP Addition Path |
|---|---|
| `users` / `orgs` tables | Add when WorkOS auth is integrated |
| `org_id` on all tables | Add for multi-tenant isolation + RLS policies |
| `integrations` table | Connection status lives in Composio, not Supabase |
| `synced_prs` / `synced_tickets` / `synced_messages` | No data sync pipeline — all data fetched real-time via Composio |
| pgvector / embeddings | Add embedding pipeline Inngest fn + vector columns for semantic search |
| Graph edge tables | Relationships traversed at query time via Composio tools |
| RLS policies | No multi-tenant isolation needed for single-user demo |
| `summary_schedule` table | Summary is button-triggered only; add for scheduled delivery |
| Billing / subscriptions | Add Stripe integration for MVP |
