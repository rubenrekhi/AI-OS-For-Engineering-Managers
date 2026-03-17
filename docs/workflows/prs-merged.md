# PRs Merged — Business Logic

## Trigger

The Inngest function `dashboard-sync` runs on two triggers:
- **Cron:** every 15 minutes (`*/15 * * * *`)
- **On-demand event:** `dashboard/sync`

Both triggers execute the full sync pipeline, which includes the PRs merged calculation.

---

## Data Source

**GitHub** — via the Composio action `GITHUB_LIST_PULL_REQUESTS`.

One call is made per repo configured in `TeamConfig.github_repos`. All calls are made in parallel using `Promise.all`.

**Parameters per call:**
```
owner:    TeamConfig.github_org
repo:     <each entry in TeamConfig.github_repos>
state:    "all"
per_page: 100
sort:     "updated"
```

The `state: "all"` parameter returns open, closed, and merged PRs in a single call. There is no separate "merged only" fetch. `per_page: 100` caps results per repo; `sort: "updated"` prioritises recently active PRs.

---

## Fetch Logic

Source: `src/inngest/dashboard-sync.ts`, Step 1 (`gather-external-data`).

```
executeTool("GITHUB_LIST_PULL_REQUESTS", { owner, repo, state: "all", per_page: 100, sort: "updated" }, entityId)
```

The `entityId` is `TeamConfig.composio_connection_id`. Results are collected as:
```
prsByRepo: Array<{ repo: string; prs: RawPR[] }>
```

After all per-repo fetches complete, the full flat list is derived as:
```
allPRs = prsByRepo.flatMap(({ prs }) => prs)
```

---

## Filtering / Criteria

Source: `src/services/dashboard.ts`, function `aggregatePRCounts`.

A PR is counted as merged if and only if:

1. `pr.merged_at` is non-null and non-empty (i.e. the PR was actually merged, not just closed).
2. `new Date(pr.merged_at)` falls within the UTC week boundary for either **this week** or **last week**.

Week boundaries are computed by `getWeekBounds` and `getLastWeekBounds` in `src/utils/dates.ts`:
- **This week:** Monday 00:00:00 UTC → Sunday 23:59:59.999 UTC of the current ISO week.
- **Last week:** Monday 00:00:00 UTC → Sunday 23:59:59.999 UTC of the prior ISO week (7 days back).

PRs with `merged_at` outside both windows are silently ignored — they do not affect any stored count.

No author filter is applied. All PRs across all repos are counted regardless of which engineer merged them.

---

## Aggregation

Source: `src/services/dashboard.ts`, function `aggregatePRCounts`.

```
prs_merged_this_week: count of PRs where merged_at falls in this week's Mon–Sun UTC window
prs_merged_last_week: count of PRs where merged_at falls in last week's Mon–Sun UTC window
```

The trend direction is then derived by `computeTrend`:
```
pr_trend: "up"   if prs_merged_this_week > prs_merged_last_week
          "down" if prs_merged_this_week < prs_merged_last_week
          "flat" if equal
```

Note: `aggregatePRCounts` receives `prsByRepo` as a `RawPR[][]` (array of arrays). In `dashboard-sync.ts` it is called with `[allPRs]` — a single-element wrapper array — meaning the outer loop iterates once over the full flat PR list.

---

## Database Persistence

Source: `src/repositories/metrics.ts`, function `updateDashboardMetrics`.

**Table:** `dashboard_metrics` (single-row table)

**Fields written:**
| Field | Type | Value |
|---|---|---|
| `prs_merged_this_week` | `number` | count of merged PRs in current Mon–Sun UTC window |
| `prs_merged_last_week` | `number` | count of merged PRs in prior Mon–Sun UTC window |
| `pr_trend` | `'up' \| 'down' \| 'flat'` | derived by comparing the two counts |
| `synced_at` | `string` (ISO timestamp) | set to `new Date().toISOString()` at write time |

**Write pattern:** the repository fetches the existing row's `id` via `SELECT id ... SINGLE`, then issues an `UPDATE ... WHERE id = <existing.id>`. There is no INSERT path — the row must already exist. This is not an upsert; it is a blind update of the single pre-seeded row.

**Also written in the same call:** `computeUpcomingCycleMetrics(linearCyclesRaw)` is spread into the same `updateDashboardMetrics` invocation, adding upcoming-sprint fields (e.g. next cycle name, start/end dates, estimated scope) to the row alongside the PR metrics.

**Also written in Step 3:** `upsertTeamActivity(activity)` writes per-engineer activity rows to the `team_activity` table. This uses additional data fetched in Step 1: per-open-PR review comments (`GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST`), issue comments (`GITHUB_LIST_ISSUE_COMMENTS`), repo commits (`GITHUB_LIST_COMMITS`, 48h lookback), and a broader Slack presence fetch (`SLACK_SEARCH_MESSAGES` with `query: "after:<yesterday>"`, `count: 50`).

---

## Deduplication

There is no deduplication for PRs merged counts. GitHub returns each PR once per `GITHUB_LIST_PULL_REQUESTS` call, and each repo is fetched independently. No cross-repo deduplication or PR-level ID tracking is performed. PRs cannot appear in multiple repos, so double-counting is not possible by design.

---

## Read Path (API)

The stored counts are served by `GET /api/dashboard/metrics` (`src/app/api/dashboard/metrics/route.ts`).

The endpoint calls `getDashboardMetrics()` (reads the single `dashboard_metrics` row) and passes the result through `enrichMetrics()` (`src/services/dashboard.ts`), which adds two computed fields:

```
prs_percentage_change: ((this_week - last_week) / last_week) * 100  — null if last_week === 0
tickets_percentage_change: same pattern for tickets
```

These computed fields are not persisted; they are derived on every read.
