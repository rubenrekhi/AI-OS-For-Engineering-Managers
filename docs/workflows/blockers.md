# Blockers Workflow

## Trigger

The blockers pipeline runs as part of the `dashboard-sync` Inngest function.

- **Cron schedule:** every 15 minutes (`*/15 * * * *`)
- **Manual trigger:** `dashboard/sync` event
- **Inngest function id:** `dashboard-sync`
- **Blockers step label:** `detect-and-validate-blockers`

---

## Data Sources

Three sources are checked per sync:

| Source | Composio Action | Scope |
|--------|----------------|-------|
| GitHub PRs | `GITHUB_LIST_PULL_REQUESTS` | All repos in `TeamConfig.github_repos`, `state: "all"`, `per_page: 100`, `sort: "updated"` |
| GitHub PR reviews | `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST` | Open PRs only |
| Linear issues | `LINEAR_RUN_QUERY_OR_MUTATION` (GraphQL) | All issues for `TeamConfig.linear_team_id` |
| Slack messages | `SLACK_SEARCH_MESSAGES` | Channels in `TeamConfig.slack_channel_ids`, 48-hour lookback |

**Slack query string:** `blocked OR delayed OR risk OR at-risk after:<yesterday>` where `<yesterday>` is 48 hours ago (UTC date). 48 hours is used instead of 24 to avoid missing EST messages when the server runs UTC.

**Linear GraphQL fields fetched per issue:** `id`, `identifier`, `title`, `url`, `updatedAt`, `state { name }`, `assignee { id name email }`, `labels { nodes { name } }`, `description`, `relations { nodes { type relatedIssue { id identifier title state { name } } } }`

---

## Blocker Criteria

### 1. Stale PR (`detectStalePRs`)

Source: `github`. Detection method tag: `stale_pr`.

A PR is a blocker when:

```
now - max(pr.updated_at, latest review submitted_at) > TeamConfig.stale_pr_hours
```

- `stale_pr_hours` is read from `TeamConfig.stale_pr_hours` (configurable per team).
- "Last activity" is the later of `pr.updated_at` and the most recent review's `submitted_at`. If no reviews exist, only `pr.updated_at` is used.
- Only open PRs (`state === "open"`) are evaluated.
- `blocked_reason` stored: `stale_review`.

### 2. Blocked Linear Ticket (`detectBlockedTickets`)

Source: `linear`. Detection method tag: one of `relation`, `state`, `label`, `description`.

Four signals are checked, evaluated in priority order:

| Priority | Signal | Condition | Tag |
|----------|--------|-----------|-----|
| 1 | "Blocked by" relation | A non-terminal issue has a `blocks` relation whose `relatedIssue.id` matches this issue | `relation` |
| 2 | Blocked state | `issue.state.name` matches `/\bblocked\b/i` | `state` |
| 3 | Blocked label | Any label name in `issue.labels.nodes` matches `/\bblocked\b/i` | `label` |
| 4 | Description text | `issue.description` matches `/\b(blocked\s+(on|by|due\s+to|waiting)|currently\s+blocked|is\s+blocked|still\s+blocked)\b/i` | `description` |

An issue triggers if **any one** of these four conditions is true. Terminal issues (state name matching `/^(done|completed?|cancelled?|duplicate)$/i`) are excluded from both detection and from the "blocking" side of relation checks.

`blocked_reason` stored: `blocked_status`.

### 3. Slack Blocker (`detectBlockedFromSlack`)

Source: `slack`. Detection method tag: `slack`.

Slack messages returned from the search are pre-filtered to those whose `text` matches `/\bblocked\b/i` (whole-word, case-insensitive — avoids "unblocked"). Each passing message becomes a candidate.

`blocked_reason` stored: `blocked_status`.

---

## AI Validation and Deduplication Pipeline

After raw detection, candidates pass through four sequential steps before database write:

### Step 1: AI Validation (`validateBlockersWithAI`)

- **Trusted (bypass AI):** candidates with `_detectionMethod` of `relation`, `state`, `label`, or `stale_pr`. These pass through unchanged.
- **Needs validation:** candidates with `_detectionMethod` of `description` or `slack`.

All free-text candidates are sent to Claude in a single batched `generateObject` call. Claude returns `is_blocker: true/false` per `source_id`. Items where `is_blocker` is false are dropped.

Grounds for rejection: resolved ("unblocked", "fixed"), hypothetical, historical, ambiguous, or non-work-blocking use of "blocked" (e.g. "blocked out time").

### Step 2: Regex Deduplication (`deduplicateBlockers`)

Slack entries that contain a Linear ticket identifier (e.g. `SEV-16`) or PR number (e.g. `#9`) in their text are merged into the matching structured (Linear/GitHub) entry. The Slack message text is appended to `slack_context` on the structured entry (multiple matches join with ` | `). Slack entries with no matching identifier remain as standalone blockers.

### Step 3: Semantic Deduplication (`semanticDeduplicateBlockers`)

Runs only if standalone Slack entries remain after Step 2. A single batched Claude `generateObject` call checks each unmatched Slack entry against:
- Active structured blockers — merge if the Slack message clearly describes the same blocker (no identifier required)
- Recently resolved Linear issues — drop if the Slack message refers to work that is now in a terminal state
- Bot commands (e.g. `@Linear create a ticket...`) — drop these; they are not blocker reports

### Step 4: AI Summarization (`summarizeBlockers`)

A single batched Claude `generateObject` call generates two fields for every surviving blocker:

- `ai_title`: max 60 characters, prefixed with identifier (e.g. `SEV-16: Chat UI backend wiring blocked`)
- `description`: single factual sentence, max 160 characters, stating why it's blocked or how long it's been stale; incorporates `slack_context` if present

Claude receives: `identifier`, `title`, `blocked_reason`, staleness in days, `slack_context`, and up to 400 characters of the raw Linear issue description.

---

## Database Persistence

**Table:** `blocked_items`

**Write strategy:** delete-and-reinsert with `first_detected_at` preservation. On every sync, existing `first_detected_at` values are read into a lookup map keyed by `source:source_id`, then all rows are deleted and the new set is bulk-inserted. For blockers that existed in the previous sync, the original `first_detected_at` is carried over; for newly detected blockers, `first_detected_at` is set to `now()`.

**Function:** `syncBlockedItems` in `src/repositories/blockers.ts`

**Fields written per row:**

| Field | Type | Source |
|-------|------|--------|
| `source` | `'linear' \| 'github' \| 'slack'` | Detection function |
| `source_id` | `string` | PR number (string), Linear issue `id`, Slack message `ts` |
| `title` | `string` | Raw PR title / issue title / Slack text (truncated to 120 chars) |
| `identifier` | `string \| null` | `#<pr_number>`, Linear `identifier` (e.g. `SEV-16`), `#<channel_name>` or `"slack"` |
| `owner_name` | `string \| null` | Engineer `display_name` if resolved, else GitHub login / null |
| `engineer_id` | `string \| null` | `Engineer.id` if matched, else null |
| `source_url` | `string` | PR `html_url`, Linear issue `url`, Slack `permalink` |
| `blocked_reason` | `'blocked_status' \| 'stale_review' \| 'low_activity' \| null` | `stale_review` for PRs, `blocked_status` for Linear/Slack |
| `last_activity_at` | `string \| null` | ISO timestamp of last activity (PR: max of updated_at/review; Linear: `updatedAt`; Slack: ts converted from Unix float) |
| `slack_context` | `string \| null` | Merged Slack message text(s) from deduplication steps |
| `ai_title` | `string \| null` | Claude-generated short title |
| `description` | `string \| null` | Claude-generated one-sentence explanation |
| `first_detected_at` | `string` | Preserved from prior sync if the blocker existed; otherwise `now()`. Used by the weekly report for accurate "blocked for X days" duration |
| `synced_at` | `string` | `new Date().toISOString()` at insert time |

`DashboardMetrics.blocked_count` is also updated each sync with `blockers.length`.

---

## Read API

**Endpoint:** `GET /api/dashboard/blockers`

**Implementation:** `src/app/api/dashboard/blockers/route.ts` → `getBlockedItems()` in `src/repositories/blockers.ts`

Selects all rows from `blocked_items` and appends a computed `stale_hours` field:

```
stale_hours = floor((now - last_activity_at) / 3_600_000)   // null if last_activity_at is null
```

---

## Resolution Logic

There is no incremental resolution tracking. On each sync:

1. Existing `first_detected_at` values are read into a `Map<"source:source_id", timestamp>`.
2. All current `blocked_items` rows are deleted.
3. Only items that still meet blocker criteria (post-validation and deduplication) are re-inserted, with `first_detected_at` preserved from the map for returning blockers or set to `now()` for new ones.

An item is implicitly resolved when it no longer appears in the new set — i.e. the PR was reviewed/merged/closed, the Linear issue moved to a terminal state or lost its blocked label/relation/description match, or the Slack message aged out of the 48-hour search window. When a resolved blocker reappears in a future sync, it receives a fresh `first_detected_at`.

The semantic deduplication step (`semanticDeduplicateBlockers`) also explicitly drops Slack entries that Claude identifies as referencing a recently resolved Linear issue (terminal state: done, completed, cancelled, duplicate).
