# Stale PRs Workflow

## Trigger

The stale PR detection runs inside the `dashboardSync` Inngest function (`src/inngest/dashboard-sync.ts`).

Schedule: `*/15 * * * *` (every 15 minutes). Also fires on the `dashboard/sync` event for manual runs.

---

## Data Source

GitHub. PRs are fetched across all repos listed in `TeamConfig.github_repos` using the Composio action `GITHUB_LIST_PULL_REQUESTS` with `state: "all"`. The response is filtered to `state === "open"` before stale detection runs.

For each open PR, reviews are fetched with `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST` (parameters: `owner`, `repo`, `pull_number`). The reviews and PRs arrays are index-aligned: `reviews[i]` corresponds to `openPRs[i]`.

---

## Fetch Logic

```
config.github_repos.forEach(repo =>
  GITHUB_LIST_PULL_REQUESTS({ owner: config.github_org, repo, state: "all", per_page: 100, sort: "updated" })
)
// → flatten, filter pr.state === "open" → openPRsWithRepo

openPRsWithRepo.forEach(pr =>
  GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST({ owner: config.github_org, repo: pr._repo, pull_number: pr.number })
)
```

Both calls use `config.composio_connection_id` as the `entityId`.

---

## Staleness Criteria

Defined in `src/services/blockers.ts` → `detectStalePRs()`.

A PR is stale when:

```
now - lastActivityAt > staleThresholdHours * 60 * 60 * 1000
```

Where `lastActivityAt` is computed as:

- If the PR has reviews: `max(pr.updated_at, max(review.submitted_at))`
- If the PR has no reviews: `pr.updated_at`

The threshold `staleThresholdHours` is read from `TeamConfig.stale_pr_hours` (configured per team in Supabase).

---

## Database Persistence

Stale PRs are written to the `blocked_items` table as `BlockedItem` rows.

Field mapping for a stale PR:

| Field | Value |
|---|---|
| `source` | `"github"` |
| `source_id` | `String(pr.number)` |
| `title` | `pr.title` (raw); replaced by `ai_title` after Claude summarization |
| `identifier` | `"#${pr.number}"` |
| `owner_name` | Resolved engineer `display_name`, fallback to `pr.user.login`, fallback `null` |
| `engineer_id` | UUID from `Engineer` table if GitHub username matched; else `null` |
| `source_url` | `pr.html_url` |
| `blocked_reason` | `"stale_review"` |
| `last_activity_at` | ISO string of `lastActivityAt` (computed above) |
| `slack_context` | `null` initially; may be enriched by deduplication if a Slack message references this PR |
| `ai_title` | Set by `summarizeBlockers()` — short human-readable title prefixed with `#<number>` |
| `description` | Set by `summarizeBlockers()` — one sentence stating how long the PR has been inactive |
| `synced_at` | Timestamp set at insert time by `replaceBlockedItems()` |

The `DashboardMetrics.blocked_count` field is also updated with the total count of all blockers (stale PRs + Linear blocked tickets + Slack blockers combined).

### Write strategy

`replaceBlockedItems()` in `src/repositories/blockers.ts` does a full replace on every sync:

1. DELETE all rows from `blocked_items` (`.not('id', 'is', null)`)
2. INSERT the current set with a fresh `synced_at`

There is no incremental update — the entire table is replaced each cycle.

---

## AI Processing (post-detection)

Stale PRs are tagged with `_detectionMethod: "stale_pr"` and are **trusted signals** — they bypass the AI false-positive filter (`validateBlockersWithAI`) entirely.

They do pass through:
- `deduplicateBlockers()` — a Slack message mentioning `#<number>` will have its text attached to `slack_context` on the stale PR row
- `semanticDeduplicateBlockers()` — a second Claude pass may attach additional Slack context if a message semantically matches without using the PR number
- `summarizeBlockers()` — Claude generates `ai_title` (max 60 chars, prefixed with identifier) and `description` (max 160 chars, stating staleness in days) for the dashboard

---

## Resolution Logic

A stale PR is resolved implicitly: it disappears from `blocked_items` on the next sync cycle if it no longer meets the staleness criteria.

This happens when:
- The PR is merged or closed (it drops out of the `state === "open"` filter)
- The PR receives new review activity, pushing `lastActivityAt` forward past the threshold

There is no explicit resolution action or status update. Because `replaceBlockedItems()` fully replaces the table every 15 minutes, any PR that no longer qualifies as stale will simply not be present in the next insert.
