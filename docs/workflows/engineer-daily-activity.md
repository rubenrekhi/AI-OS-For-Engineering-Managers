# Workflow: Engineer Daily Activity Scores

## Trigger

Inngest function `dashboard-sync` runs on two triggers:
- **Cron:** `*/15 * * * *` (every 15 minutes)
- **Event:** `dashboard/sync` (manual trigger)

Defined in `src/inngest/dashboard-sync.ts`. The activity scoring work runs in **Step 3** (`aggregate-and-write`) of that function — the same step that writes dashboard metrics and blocked items. No separate Inngest function exists for this workflow.

---

## Data Source(s)

Six data sources contribute signals, all fetched in Step 1 (`gather-external-data`):

| Signal | Source | Composio action |
|---|---|---|
| Commits | GitHub | `GITHUB_LIST_COMMITS` |
| PRs merged | GitHub | `GITHUB_LIST_PULL_REQUESTS` |
| PR reviews | GitHub | `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST` |
| PR review comments + issue comments | GitHub | `GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST`, `GITHUB_LIST_ISSUE_COMMENTS` |
| Tickets completed | Linear | `LINEAR_RUN_QUERY_OR_MUTATION` (GraphQL) |
| Slack messages | Slack | `SLACK_SEARCH_MESSAGES` |

Engineer identity is resolved across all three platforms using `resolveEngineerByGithub()`, `resolveEngineerByLinear()`, and `resolveEngineerBySlack()` in `src/services/engineers.ts`, matching against `Engineer.github_username`, `Engineer.linear_user_id`, and `Engineer.slack_user_id` respectively.

---

## Fetch Logic

All data is fetched in Step 1 (`gather-external-data`) of the parent `dashboard-sync` function. The parameters relevant to activity scoring are:

**Commits** — `GITHUB_LIST_COMMITS` called once per repo in `config.github_repos`:
```
owner: config.github_org
repo:  <each repo>
since: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
```
Results are flattened across all repos into a single `commitsRaw` array.

**Pull requests** — `GITHUB_LIST_PULL_REQUESTS` called once per repo:
```
owner:    config.github_org
repo:     <each repo>
state:    "all"
per_page: 100
sort:     "updated"
```

**PR reviews** — `GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST` called for each open PR only, with `owner`, `repo`, and `pull_number`.

**PR review comments** — `GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST` called for each open PR, with `owner`, `repo`, and `pull_number`.

**Issue comments** — `GITHUB_LIST_ISSUE_COMMENTS` called for each open PR (GitHub treats PRs as issues for comments), with `owner`, `repo`, and `issue_number`.

**Linear issues** — `LINEAR_RUN_QUERY_OR_MUTATION` with `first: 250`, filtered to the configured `linear_team_id`. Fields fetched include `updatedAt`, `state { name }`, and `assignee { id }`.

**Slack presence** — a second `SLACK_SEARCH_MESSAGES` call (distinct from the blocker search) with a broader query:
```
query:       `after:${yesterday}`
count:       50
channel_ids: config.slack_channel_ids
```
The `yesterday` cutoff is 48 hours before the current time (not 24h), because the server runs UTC and a 24-hour window would miss messages sent "yesterday" by engineers in US Eastern time.

The resulting `slackPresenceRaw` matches are extracted from `data.messages.matches` before being passed to the scoring function.

---

## Filtering / Criteria

Filtering is implemented inside `computeEngineerDailyScores()` in `src/services/engineers.ts`. Each signal is windowed to the specific UTC day being scored using `getDayUTCBounds(dateStr)` from `src/utils/dates.ts`, which returns `{ start: <YYYY-MM-DDT00:00:00.000Z>, end: <YYYY-MM-DDT23:59:59.999Z> }`.

An event is counted for a given engineer and day only if all of the following are true:

**Commits** — `commit.commit.author.date` within day bounds, `commit.author.login` resolves to a known engineer.

**PRs merged** — `pr.merged_at` is non-null, within day bounds, `pr.user.login` resolves to a known engineer.

**Reviews** — `review.submitted_at` within day bounds, `review.user.login` resolves to a known engineer.

**PR comments / issue comments** — both sets of comments are iterated together (`[...prComments, ...issueComments]`). A comment is counted if `comment.created_at` falls within day bounds and `comment.user.login` resolves to a known engineer. Both types increment the same `prComments` counter.

**Tickets completed** — a Linear issue is counted if:
- `issue.assignee.id` is non-null and `issue.updatedAt` is non-null
- `issue.state.name` matches `/done|complet/i`
- `issue.updatedAt` falls within day bounds
- `issue.assignee.id` resolves to a known engineer via `resolveEngineerByLinear()`

`completedAt` is not available in the query; `updatedAt` is used as the proxy timestamp.

**Slack messages** — a message is counted if `parseFloat(msg.ts) * 1000` (Unix timestamp in milliseconds) falls within day bounds and `msg.user` resolves to a known engineer via `resolveEngineerBySlack()`.

---

## Aggregation

`computeEngineerDailyScores()` in `src/services/engineers.ts` returns a `Map<string, number>` keyed by `engineer_id`, with scores in the range 0.0–1.0.

**Score formula:**

```
score = sum of: weight * min(raw_count / cap, 1)   for each signal
```

Each signal's raw count is clamped to its cap before weighting, so a single signal can contribute at most its full weight to the total. The final score is rounded to two decimal places via `Math.round(score * 100) / 100`.

**Signal weights and caps** (from `SCORE_WEIGHTS` in `src/services/engineers.ts`):

| Signal | Cap | Weight |
|---|---|---|
| `commits` | 5 | 0.30 |
| `prsMerged` | 2 | 0.20 |
| `reviews` | 3 | 0.20 |
| `prComments` | 5 | 0.10 |
| `ticketsCompleted` | 2 | 0.10 |
| `slackMessages` | 10 | 0.10 |

Weights sum to 1.0. An engineer who hits the cap on every signal receives a score of exactly 1.0.

Engineers with no known identity mapping for a given platform receive zero counts for that platform's signals.

---

## Database Persistence

**Table:** `engineer_daily_activity`

**`EngineerDailyActivity` interface** (from `src/types/database.ts`):

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | primary key, set by database |
| `engineer_id` | `string` | foreign key to `Engineer.id` |
| `date` | `string` | `"YYYY-MM-DD"` UTC |
| `score` | `number` | 0.0–1.0, rounded to 2 decimal places |
| `synced_at` | `string` | ISO timestamp, set to `new Date().toISOString()` on every write |

**Which days are written on each sync run** — determined by `getDaysToUpdate(now)` in `src/utils/dates.ts`:

- **Today** is always included.
- **Yesterday** is also included if and only if both conditions are true:
  1. The current time is within the 15-minute grace window after UTC midnight (`now - midnight < 15 * 60 * 1000`).
  2. Today is not Monday. (On Monday, yesterday is Sunday, which belongs to the previous week and is not scored.)

**Write strategy — `upsertDailyActivity()`** (in `src/repositories/engineerDailyActivity.ts`):

Performs a Supabase `.upsert()` with `onConflict: 'engineer_id,date'`. An existing row for a given `(engineer_id, date)` pair is fully overwritten with the newly computed score and a fresh `synced_at` timestamp. The rows passed are `Omit<EngineerDailyActivity, 'id' | 'synced_at'>` — `synced_at` is injected by the repository; `id` is managed by the database.

**Monday week seeding — `seedWeekDays()`** (in `src/repositories/engineerDailyActivity.ts`):

When the sync runs on a Monday (`now.getUTCDay() === 1`), the following runs before the normal per-day loop:

```
const tueFri = getWeekdaysUTC(getWeekBounds(now).start).slice(1);
await seedWeekDays(tueFri, engineers.map((e) => e.id));
```

`getWeekdaysUTC()` returns the five `"YYYY-MM-DD"` strings for Mon–Fri of the current week; `.slice(1)` drops Monday, leaving Tuesday through Friday. `seedWeekDays()` inserts rows with `score: 0` for every `(engineer_id, date)` combination in that set, using `onConflict: 'engineer_id,date', ignoreDuplicates: true` — existing rows are never overwritten by this seed pass.

The purpose is to ensure all future weekdays are visible in the UI with a zero baseline before any real activity is recorded.

---

## Read Path (API)

**Endpoint:** `GET /api/dashboard/engineer-activity`

**Optional query parameter:** `week` — a `"YYYY-MM-DD"` string for any date within the desired week. Defaults to the current week if omitted.

**Behavior:**

The handler in `src/app/api/dashboard/engineer-activity/route.ts` derives the Monday of the requested week by calling `getWeekBounds(anchor).start` and then `toUTCDateString()`. It passes that Monday string to `getDailyActivityForWeek(mondayDate)` in `src/repositories/engineerDailyActivity.ts`.

`getDailyActivityForWeek()` queries `engineer_daily_activity` with:
```
.gte('date', mondayDate)
.lte('date', fridayStr)   // mondayDate + 4 days
.order('date', { ascending: true })
```

Where `fridayStr` is derived by adding 4 UTC days to the Monday. The response is all rows in that Monday–Friday range, ordered by date ascending, returned as raw `EngineerDailyActivity[]` JSON with no server-side transformation.
