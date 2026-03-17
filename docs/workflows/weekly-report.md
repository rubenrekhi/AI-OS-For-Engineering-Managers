# Weekly Report Workflow

## Trigger

The report is **not scheduled automatically by a cron job**. The `generate-summary` Inngest function is triggered exclusively by the `summary/generate` event — either:

1. **On-demand via the API**: `POST /api/summary` — the route creates a `WeeklyReport` row with `status: 'generating'` and immediately sends the `summary/generate` event to Inngest.
2. **Programmatically**: any code that calls `inngest.send({ name: "summary/generate", data: { reportId, startedAt } })`.

The sidebar UI (`/dashboard/summary`) shows a "Generate Now" button that is currently wired to a mock `setTimeout` — it does not yet call `POST /api/summary`. The delivery schedule controls (day-of-week, time, Slack DM / email) in the sidebar are UI-only with no backing implementation.

The `dashboard-sync` cron (`*/15 * * * *`) does **not** trigger summary generation; it only syncs metrics, blockers, and team activity.

---

## Data Aggregation

Executed inside the `gather-data` Inngest step. All Composio calls use the `composio_connection_id` from `TeamConfig`.

**Date range for Slack signals:** 48-hour lookback from `Date.now()` (not 24h — compensates for UTC server vs EST users). Applied as `after:<YYYY-MM-DD>` in Slack search queries.

**Date range for "What Shipped" and sprint progress:** Monday 00:00:00 UTC → Sunday 23:59:59 UTC of the current week, computed by `getWeekBounds(new Date())` in `src/utils/dates.ts`. Last week's bounds are derived by shifting back 7 days.

### External API calls (via Composio `executeTool`)

**Batch 1 — parallel:**

| Tool | Key params | What it returns |
|------|-----------|-----------------|
| `GITHUB_LIST_PULL_REQUESTS` | `owner`, `repo`, `state: "all"` | All PRs per repo in `config.github_repos` |
| `LINEAR_LIST_LINEAR_STATES` | `team_id` | All workflow states for the Linear team |
| `LINEAR_RUN_QUERY_OR_MUTATION` | GraphQL: all issues with `id`, `identifier`, `title`, `url`, `updatedAt`, `state { id name }`, `assignee { id name }`, `cycle { id }` | All Linear issues for the team |
| `LINEAR_RUN_QUERY_OR_MUTATION` | GraphQL: all cycles with `name`, `number`, `startsAt`, `endsAt` | Cycle list (raw result passed through) |
| `SLACK_SEARCH_MESSAGES` | `query: "blocked OR delayed OR risk after:<date>"`, `count: 20`, `channel_ids` | Up to 20 risk-signal Slack messages |

**Batch 2 — per open PR, parallel:**

| Tool | What it returns |
|------|-----------------|
| `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST` | Reviews for each open PR |

Review requests are derived directly from `pr.requested_reviewers` — no separate API call.

**Batch 3 — per blocked issue, parallel:**

Blocked issues are Linear issues whose `state.name` matches `/\bblocked\b/i`.

| Tool | What it returns |
|------|-----------------|
| `LINEAR_GET_LINEAR_ISSUE` | Full issue with `comments.nodes` for each blocked issue |

### Data assembled for Claude

`formatGatheredData()` in `src/services/summary.ts` builds a structured markdown prompt body covering:

1. Reporting period label + active sprint name and days remaining
2. PRs merged this week (from `pr.merged_at` within the current week bounds), with WoW comparison
3. Linear tickets completed this week (from `issue.updatedAt` + completed state), with WoW comparison
4. Sprint progress breakdown: completed / in-progress / blocked / not-started counts, carry-over projection based on daily pace
5. Blocked Linear issues with latest comment text and days blocked
6. Open PRs with review state, requested reviewers, and staleness in days
7. Per-engineer workload: open PR count, open ticket count, last activity timestamp, pending review requests
8. Slack risk signals (up to 10 messages): channel, date, text snippet, author

---

## AI Generation

**Model:** `claude-sonnet-4-6` (constant `MODEL_ID` in `src/lib/ai.ts`)

**SDK call:**
```ts
generateText({
  model: claude,
  output: Output.object({ schema: WeeklyReportSchema }),
  system: systemPrompt,
  prompt: formattedDataString,
})
```

Uses Vercel AI SDK's structured output (`Output.object`) with the Zod schema `WeeklyReportSchema` from `src/types/schemas.ts` to enforce the response shape.

**System prompt** (`buildSummarySystemPrompt` in `src/services/summary.ts`):

> "You are an engineering intelligence assistant generating a weekly summary for the `{linear_team_name}` team at `{github_org}`. Your output must be structured, factual, and grounded in the data provided. Focus on what actually happened, what is blocked, what risks exist, and what should be prioritised next week. Do not invent data. If information is missing, note the gap rather than guessing."

**User prompt:** the full formatted markdown string produced by `formatGatheredData()` (see Data Aggregation above).

**Output schema (`WeeklyReportSchema`):**

| Field | Type | Description |
|-------|------|-------------|
| `whatShipped` | `{ title, owner, sourceUrl, type: "pr"\|"ticket" }[]` | Shipped PRs and tickets |
| `whatsBlocked` | `{ title, owner, reason, sourceUrl, staleHours? }[]` | Blocked items with reason |
| `keyRisks` | `{ description, evidence, severity: "high"\|"medium"\|"low" }[]` | Synthesized risks |
| `nextPriorities` | `{ title, rationale, sourceUrl? }[]` | Recommended actions for next week |

---

## Database Persistence

**Table:** `weekly_reports`

**Row lifecycle:**

1. `POST /api/summary` calls `createWeeklyReport(start, end)` — inserts a row with `status: 'generating'`, `reporting_period_start`, `reporting_period_end`. Returns the new `id`.
2. After Claude returns, the `store-result` step calls `updateWeeklyReport(reportId, { report_data, status: 'completed', model_used, generation_time_ms })`.
3. On any Inngest step failure, the `onFailure` handler calls `updateWeeklyReport(reportId, { status: 'failed', error_message })`.

**`WeeklyReport` table fields:**

| Column | Type | Notes |
|--------|------|-------|
| `id` | `string` (UUID) | Primary key |
| `report_data` | `WeeklyReportData` (JSONB) | The structured AI output |
| `reporting_period_start` | `string` (ISO date) | Monday 00:00:00 UTC of the week |
| `reporting_period_end` | `string` (ISO date) | Sunday 23:59:59 UTC of the week |
| `model_used` | `string \| null` | Set to `MODEL_ID` on completion |
| `generation_time_ms` | `number \| null` | `Date.now() - startedAt` |
| `status` | `'generating' \| 'completed' \| 'failed'` | — |
| `error_message` | `string \| null` | Populated only on failure |
| `created_at` | `string` | Set by Supabase on insert |

Repository functions: `createWeeklyReport`, `updateWeeklyReport`, `getWeeklyReport(id)`, `getLatestWeeklyReport()` in `src/repositories/reports.ts`.

`getLatestWeeklyReport` selects the most recent row with `status = 'completed'`, ordered by `created_at` descending.

---

## API Access

| Method | Path | Behaviour |
|--------|------|-----------|
| `POST` | `/api/summary` | Creates a new report row (`status: generating`), dispatches `summary/generate` Inngest event, returns `{ reportId }` |
| `GET` | `/api/summary` | Returns the latest completed report (no query param) |
| `GET` | `/api/summary?id=<reportId>` | Returns a specific report by ID |

---

## UI Surface

Route: `/dashboard/summary`

- `WeeklyReport` component (`src/components/summary/weekly-report.tsx`) renders `whatShipped`, `whatsBlocked`, `keyRisks`, and `nextPriorities` from the report. Currently uses hardcoded mock data — not yet wired to `GET /api/summary`.
- `ReportSidebar` component (`src/components/summary/report-sidebar.tsx`) shows delivery schedule controls (UI-only), a "Generate Now" button (currently a 3-second mock timeout, not calling the API), and a hardcoded report history list.

---

## Retry and Idempotency

**Retry:** Inngest automatically retries failed steps. If a step throws, Inngest retries it with backoff. The `onFailure` handler only fires after all retries are exhausted, at which point it marks the report `failed`.

**Idempotency:** There is no deduplication guard on `POST /api/summary`. Each call creates a new `weekly_reports` row. Calling it twice in the same week produces two rows. The `getLatestWeeklyReport` query always returns the most recently completed row, so the most recent successful generation wins for display.

**Partial failure:** Each Inngest step (`gather-data`, `synthesize-with-claude`, `store-result`) is an independently retried unit. If `gather-data` succeeds but `synthesize-with-claude` fails and retries, external data is re-fetched on each retry (no intermediate caching between attempts).
