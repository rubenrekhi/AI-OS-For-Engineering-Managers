# EM Intelligence Platform — Demo Database Schema

**Supabase (Postgres) · Demo phase only · 7 tables · No auth, no RLS, no embeddings**

---

## Overview

The demo database is minimal. There is no user authentication, no multi-tenant isolation, no synced integration data, and no vector embeddings. The database serves four purposes: store the dashboard's cached metrics (refreshed every 15 minutes by Inngest), store chatbot conversation history, store generated weekly reports, and hold configuration for which repos/team/channels are in scope plus engineer identity mappings.

> **Design principles:** Every table is designed to be trivially extendable to multi-tenant later by adding an `org_id` column. For the demo, there's a single implicit org — your own team. No RLS policies are applied. No foreign keys to a users table (there are no users — just you). Config is seeded once and rarely changes.

---

## Table Summary

| Table               | Category  | Purpose                                                       | Written By            |
| ------------------- | --------- | ------------------------------------------------------------- | --------------------- |
| `team_config`       | Config    | Linear team, GitHub repos, Slack channels, stale PR threshold | Seed script           |
| `engineers`         | Config    | Unified identity: display name + GitHub + Linear + Slack IDs  | Seed script           |
| `dashboard_metrics` | Cache     | PR/ticket counts, trends (up/down/flat), last sync time       | Inngest cron (15 min) |
| `blocked_items`     | Cache     | Blocked tickets + stale PRs with owner, link, staleness       | Inngest cron (15 min) |
| `team_activity`     | Cache     | Per-engineer: open tickets, open PRs, last activity           | Inngest cron (15 min) |
| `weekly_reports`    | AI Output | Generated 4-section summary JSON from Claude                  | Inngest summary fn    |
| `chat_sessions`     | Chat      | Conversation history for chatbot context retention            | /api/chat route       |

---

## 1. Configuration Tables

Seeded once during setup. Rarely modified. These tell the dashboard cron and the chatbot agent what scope of data to look at.

### 1.1 `team_config`

Scoping configuration: which repos, team, and channels to monitor.

| Column                   | Type          | Null | Description                                                  |
| ------------------------ | ------------- | ---- | ------------------------------------------------------------ |
| **`id`** (PK)            | `uuid`        | NO   | Primary key, default `gen_random_uuid()`                     |
| `linear_team_id`         | `text`        | NO   | Linear team UUID — the single team being tracked             |
| `linear_team_name`       | `text`        | YES  | Human-readable team name (e.g. "Engineering")                |
| `github_org`             | `text`        | NO   | GitHub org or user (e.g. "acme-corp")                        |
| `github_repos`           | `text[]`      | NO   | Array of repo names to track (e.g. {"api", "web", "mobile"}) |
| `slack_channel_ids`      | `text[]`      | NO   | Array of Slack channel IDs to search (e.g. {"C04ABC123"})    |
| `stale_pr_hours`         | `integer`     | NO   | Threshold in hours for flagging stale PRs. Default: 48       |
| `composio_connection_id` | `text`        | YES  | Composio connection ID for linked accounts                   |
| `created_at`             | `timestamptz` | NO   | Row creation time, default `now()`                           |
| `updated_at`             | `timestamptz` | NO   | Last modification time, default `now()`                      |

### 1.2 `engineers`

Unified engineer identity: maps GitHub username → Linear user ID → Slack member ID. This is the table that solves the identity mapping problem (OQ-5 from the PRD).

| Column                | Type          | Null | Description                                                   |
| --------------------- | ------------- | ---- | ------------------------------------------------------------- |
| **`id`** (PK)         | `uuid`        | NO   | Primary key, default `gen_random_uuid()`                      |
| `display_name`        | `text`        | NO   | Human-readable name shown in dashboard (e.g. "Sarah Chen")    |
| `github_username`     | `text`        | YES  | GitHub username (e.g. "sarahchen")                            |
| `linear_user_id`      | `text`        | YES  | Linear user UUID                                              |
| `linear_display_name` | `text`        | YES  | Name as it appears in Linear                                  |
| `slack_user_id`       | `text`        | YES  | Slack member ID (e.g. "U04ABC123")                            |
| `slack_display_name`  | `text`        | YES  | Name/handle as it appears in Slack                            |
| `email`               | `text`        | YES  | Email — useful for cross-referencing if names differ          |
| `is_active`           | `boolean`     | NO   | Whether this engineer is currently on the team. Default: true |
| `created_at`          | `timestamptz` | NO   | Row creation time, default `now()`                            |

**Indexes:** Partial unique indexes on `github_username`, `linear_user_id`, and `slack_user_id` (WHERE NOT NULL) to ensure no duplicate mappings.

> **Why engineers is a config table, not synced data:** In the demo, you manually seed this table with your team's identity mappings. The chatbot and dashboard cron use it to resolve "sarahchen" (GitHub) → "Sarah Chen" (display name) → "U04ABC123" (Slack). In the full MVP, this would be populated during an onboarding step where the EM confirms the mappings.

---

## 2. Dashboard Cache Tables

Written by the Inngest cron job every 15 minutes. Read by the dashboard's API routes. These tables are the only data source for the dashboard — the frontend never calls GitHub, Linear, or Slack directly.

### 2.1 `dashboard_metrics`

Aggregate delivery pulse numbers and trend indicators. Single row, upserted each cron cycle.

| Column                        | Type          | Null | Description                                                 |
| ----------------------------- | ------------- | ---- | ----------------------------------------------------------- |
| **`id`** (PK)                 | `uuid`        | NO   | Primary key, default `gen_random_uuid()`                    |
| `prs_merged_this_week`        | `integer`     | NO   | Count of GitHub PRs merged in the current week (Mon-Sun)    |
| `prs_merged_last_week`        | `integer`     | NO   | Count of PRs merged previous week — used for trend calc     |
| `pr_trend`                    | `text`        | NO   | Trend direction: 'up', 'down', or 'flat'. CHECK constraint. |
| `tickets_completed_this_week` | `integer`     | NO   | Count of Linear tickets moved to Done this week             |
| `tickets_completed_last_week` | `integer`     | NO   | Count of tickets completed previous week                    |
| `ticket_trend`                | `text`        | NO   | Trend direction: 'up', 'down', or 'flat'. CHECK constraint. |
| `blocked_count`               | `integer`     | NO   | Total count of blocked items (tickets + stale PRs)          |
| `synced_at`                   | `timestamptz` | NO   | When this data was last refreshed by the cron job           |

### 2.2 `blocked_items`

Blocked Linear tickets and stale GitHub PRs needing attention. Entire table is deleted and re-inserted each cron cycle.

| Column                 | Type          | Null | Description                                                            |
| ---------------------- | ------------- | ---- | ---------------------------------------------------------------------- |
| **`id`** (PK)          | `uuid`        | NO   | Primary key, default `gen_random_uuid()`                               |
| `source`               | `text`        | NO   | 'linear' or 'github'. CHECK constraint.                                |
| `source_id`            | `text`        | NO   | External ID (Linear issue UUID or GitHub PR number)                    |
| `title`                | `text`        | NO   | Ticket title or PR title                                               |
| `identifier`           | `text`        | YES  | Human-readable ID (e.g. "ENG-42" or "PR #338")                         |
| `owner_name`           | `text`        | YES  | Display name of assignee/author (resolved from engineers table)        |
| **`engineer_id`** (FK) | `uuid`        | YES  | FK → engineers.id. Nullable if engineer not yet mapped.                |
| `source_url`           | `text`        | NO   | Direct link to the Linear ticket or GitHub PR                          |
| `blocked_reason`       | `text`        | YES  | 'blocked_status', 'stale_review', or 'low_activity'. CHECK constraint. |
| `last_activity_at`     | `timestamptz` | YES  | When the item last had activity (comment, commit, status change)       |
| `stale_hours`          | `integer`     | YES  | Hours since last activity — precomputed for display                    |
| `synced_at`            | `timestamptz` | NO   | When this row was written by the cron job                              |

### 2.3 `team_activity`

Per-engineer snapshot of open work items and last activity. One row per engineer, upserted each cron cycle via unique index on `engineer_id`.

| Column                 | Type          | Null | Description                                            |
| ---------------------- | ------------- | ---- | ------------------------------------------------------ |
| **`id`** (PK)          | `uuid`        | NO   | Primary key, default `gen_random_uuid()`               |
| **`engineer_id`** (FK) | `uuid`        | NO   | FK → engineers.id                                      |
| `display_name`         | `text`        | NO   | Denormalized for fast dashboard reads (avoids join)    |
| `open_tickets`         | `integer`     | NO   | Count of open Linear tickets assigned to this engineer |
| `open_prs`             | `integer`     | NO   | Count of open GitHub PRs authored by this engineer     |
| `last_activity_at`     | `timestamptz` | YES  | Most recent activity across all systems                |
| `last_activity_source` | `text`        | YES  | 'linear', 'github', or 'slack'. CHECK constraint.      |
| `synced_at`            | `timestamptz` | NO   | When this row was written by the cron job              |

> **Cache refresh strategy:** The Inngest cron job deletes all rows from `blocked_items` and `team_activity`, then inserts the fresh set. `dashboard_metrics` is upserted (single row). This is simpler than diffing and perfectly fine for a single-team demo. The `synced_at` column drives the "Last updated X minutes ago" display.

---

## 3. AI Output Tables

### 3.1 `weekly_reports`

Generated weekly summaries. Each row is one report triggered by the "Generate Weekly Summary" button. The `report_data` JSONB column stores the exact output of Claude's `generateObject()` call.

| Column                   | Type          | Null | Description                                                                       |
| ------------------------ | ------------- | ---- | --------------------------------------------------------------------------------- |
| **`id`** (PK)            | `uuid`        | NO   | Primary key, default `gen_random_uuid()`                                          |
| `report_data`            | `jsonb`       | NO   | Full WeeklyReport object: { whatShipped, whatsBlocked, keyRisks, nextPriorities } |
| `reporting_period_start` | `date`        | NO   | Start of reporting period (Monday)                                                |
| `reporting_period_end`   | `date`        | NO   | End of reporting period (Sunday)                                                  |
| `model_used`             | `text`        | YES  | LLM model used (e.g. "claude-sonnet-4-5-20250514")                                |
| `generation_time_ms`     | `integer`     | YES  | How long the generation took in milliseconds                                      |
| `status`                 | `text`        | NO   | 'generating', 'completed', or 'failed'. Default: 'generating'. CHECK constraint.  |
| `error_message`          | `text`        | YES  | Error details if status = 'failed'                                                |
| `created_at`             | `timestamptz` | NO   | When generation was triggered, default `now()`                                    |

#### `report_data` JSONB Structure (Zod Schema)

```json
{
  "whatShipped": [
    {
      "title": "string",
      "owner": "string",
      "sourceUrl": "string",
      "type": "pr | ticket"
    }
  ],
  "whatsBlocked": [
    {
      "title": "string",
      "owner": "string",
      "reason": "string",
      "sourceUrl": "string",
      "staleHours": "number?"
    }
  ],
  "keyRisks": [
    {
      "description": "string",
      "evidence": "string",
      "severity": "high | medium | low"
    }
  ],
  "nextPriorities": [
    { "title": "string", "rationale": "string", "sourceUrl": "string?" }
  ]
}
```

---

## 4. Chat Tables

### 4.1 `chat_sessions`

Chatbot conversation history for context retention. Each session is one conversation thread. Messages are stored as a JSONB array so the entire history can be sent to Claude in one read.

| Column          | Type          | Null | Description                                           |
| --------------- | ------------- | ---- | ----------------------------------------------------- | ------------------------------------------------------------- |
| **`id`** (PK)   | `uuid`        | NO   | Primary key = session ID, default `gen_random_uuid()` |
| `messages`      | `jsonb`       | NO   | Array of `{ role: "user"                              | "assistant", content: string, toolCalls?: [], sources?: [] }` |
| `message_count` | `integer`     | NO   | Number of messages in this session. Default: 0        |
| `created_at`    | `timestamptz` | NO   | When the session started, default `now()`             |
| `updated_at`    | `timestamptz` | NO   | Last message timestamp, default `now()`               |

> **Why persist in Supabase instead of React state?** Page refresh doesn't kill context, you can show recent conversations, and you're already set up for multi-user when auth is added. Cost is one extra API call per message — negligible.

---

## 5. Complete SQL Migration

Copy-paste into the Supabase SQL editor. Run once during setup.

```sql
-- ============================================
-- EM Intelligence Platform — Demo Schema
-- Supabase (Postgres) · 7 tables · No RLS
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
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name         text NOT NULL,
  github_username      text,
  linear_user_id       text,
  linear_display_name  text,
  slack_user_id        text,
  slack_display_name   text,
  email                text,
  is_active            boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_engineers_github ON engineers(github_username) WHERE github_username IS NOT NULL;
CREATE UNIQUE INDEX idx_engineers_linear ON engineers(linear_user_id) WHERE linear_user_id IS NOT NULL;
CREATE UNIQUE INDEX idx_engineers_slack  ON engineers(slack_user_id) WHERE slack_user_id IS NOT NULL;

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
  synced_at                   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE dashboard_metrics
  ADD CONSTRAINT chk_pr_trend CHECK (pr_trend IN ('up', 'down', 'flat')),
  ADD CONSTRAINT chk_ticket_trend CHECK (ticket_trend IN ('up', 'down', 'flat'));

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
  stale_hours      integer,
  synced_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE blocked_items
  ADD CONSTRAINT chk_source CHECK (source IN ('linear', 'github')),
  ADD CONSTRAINT chk_reason CHECK (blocked_reason IN ('blocked_status', 'stale_review', 'low_activity'));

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
  ADD CONSTRAINT chk_activity_source CHECK (last_activity_source IN ('linear', 'github', 'slack'));

CREATE UNIQUE INDEX idx_team_activity_engineer ON team_activity(engineer_id);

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
  ADD CONSTRAINT chk_status CHECK (status IN ('generating', 'completed', 'failed'));

CREATE INDEX idx_reports_created ON weekly_reports(created_at DESC);

-- 7. Chat: conversation sessions
CREATE TABLE chat_sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  messages      jsonb NOT NULL DEFAULT '[]'::jsonb,
  message_count integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_updated ON chat_sessions(updated_at DESC);

-- Seed: initial dashboard_metrics row (cron upserts this)
INSERT INTO dashboard_metrics (
  prs_merged_this_week, prs_merged_last_week, pr_trend,
  tickets_completed_this_week, tickets_completed_last_week, ticket_trend,
  blocked_count
) VALUES (0, 0, 'flat', 0, 0, 'flat', 0);
```

---

## 6. What's NOT in This Schema

Deliberately excluded for the demo — each is part of the full MVP:

- **users / orgs tables** — No auth in demo. Single implicit user.
- **integrations table** — Connection status managed in Composio, not Supabase.
- **synced_prs / synced_tickets / synced_messages** — No data sync pipeline. All data fetched real-time via Composio.
- **embeddings / vectors (pgvector)** — Rely on native API search instead of semantic search.
- **graph edge tables** — No knowledge graph. Relationships traversed at query time via Composio tools.
- **RLS policies** — No multi-tenant isolation. Single user, single team.
- **summary_schedule table** — No scheduled delivery. Summary triggered by button click only.
- **billing / subscriptions** — No Stripe integration for demo.
