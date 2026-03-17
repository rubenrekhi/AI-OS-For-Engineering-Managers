# Workflow: Tickets Completed

## Trigger

Inngest function `dashboard-sync` runs on two triggers:
- **Cron:** `*/15 * * * *` (every 15 minutes)
- **Event:** `dashboard/sync` (manual trigger)

Defined in `src/inngest/dashboard-sync.ts`.

---

## Data Source

**Linear** — issues fetched via the Composio action `LINEAR_RUN_QUERY_OR_MUTATION` using a GraphQL query.

No GitHub or Slack data is used for the tickets-completed calculation.

---

## Fetch Logic

**Composio action:** `LINEAR_RUN_QUERY_OR_MUTATION`

**Parameters:**
```
query: `{
  issues(first: 250, filter: { team: { id: { eq: "<config.linear_team_id>" } } }) {
    nodes {
      id identifier title url updatedAt
      state { name }
      assignee { id name email }
      labels { nodes { name } }
      description
      relations { nodes { type relatedIssue { id identifier title state { name } } } }
    }
  }
}`
entityId: config.composio_connection_id
```

This fetches **all issues** for the configured Linear team — no state filter is applied at the query level. State filtering happens in-process.

---

## Filtering / Criteria

Implemented in `aggregateTicketCounts()` in `src/services/dashboard.ts`.

An issue is counted as "completed" if **both** conditions are true:

1. `issue.state.name` matches the regex `/done|complet/i`
   - Matches: "Done", "Completed", "Complete", etc.
   - The `_linearStates` parameter (from `LINEAR_LIST_LINEAR_STATES`) is passed to this function but is unused — state resolution is done entirely via the name string on each issue.

2. `issue.updatedAt` falls within the target week's bounds.
   - `completedAt` is not available in the query response; `updatedAt` is used as a proxy for when the issue transitioned to a terminal state.

Week bounds are calculated in UTC, Monday 00:00:00 → Sunday 23:59:59, by `getWeekBounds()` and `getLastWeekBounds()` in `src/utils/dates.ts`.

---

## Aggregation

`aggregateTicketCounts()` produces two counts:

| Output field | Logic |
|---|---|
| `tickets_completed_this_week` | issues matching criteria with `updatedAt` in current Mon–Sun UTC week |
| `tickets_completed_last_week` | issues matching criteria with `updatedAt` in previous Mon–Sun UTC week |

`computeTrend()` then compares the two counts and produces `ticket_trend`: `"up"` / `"down"` / `"flat"`.

The API endpoint `GET /api/dashboard/metrics` additionally computes `tickets_percentage_change` (rounded integer percent change, or `null` if `tickets_completed_last_week === 0`) via `enrichMetrics()` in `src/services/dashboard.ts`.

---

## Database Persistence

**Table:** `dashboard_metrics`

**Fields written:**

| Field | Type | Value |
|---|---|---|
| `tickets_completed_this_week` | `number` | count of completed issues in current week |
| `tickets_completed_last_week` | `number` | count of completed issues in last week |
| `ticket_trend` | `'up' \| 'down' \| 'flat'` | comparison of this week vs last week |
| `synced_at` | `string` (ISO timestamp) | set to `new Date().toISOString()` on every write |

**Write strategy:** The `updateDashboardMetrics()` function in `src/repositories/metrics.ts` always performs an **UPDATE** (never INSERT) on the single existing row, identified by selecting `id` first. There is no upsert or multi-row logic — the table is expected to contain exactly one row at all times.

**Also written in the same call:** `computeUpcomingCycleMetrics(linearCyclesRaw)` is spread into the same `updateDashboardMetrics` invocation alongside the ticket fields. The cycles data comes from a separate GraphQL query (`cycles` filtered by `startsAt: { gt: now }`) fetched in the same Step 1 as the issues query. Note: `LINEAR_GET_CYCLES_BY_TEAM_ID` is not used here because it omits `startsAt` and issues — the GraphQL action is used instead.

No deduplication is needed: the entire metrics row is overwritten on every sync run.

---

## No Deduplication

Issue data is fetched fresh from Linear on every cron run. The `dashboard_metrics` table holds a single row that is fully overwritten each time. There is no accumulation, history, or deduplication of ticket counts across runs.
