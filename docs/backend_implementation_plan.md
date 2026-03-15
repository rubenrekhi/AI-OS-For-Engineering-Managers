# Backend Implementation Plan — Phase 2 → Demo Complete

> Picks up after `feat/supabase` merged ✅
> Reference docs: `docs/architecture.md`, `docs/database-schema.md`

---

## Branch Strategy

| Phase | Branch | Merges into |
|-------|--------|-------------|
| 2 — Composio | `feat/composio` ← you are here | `main` |
| 3 — Inngest + Pipeline | `feat/inngest` | `main` |
| 4 — Claude + Chat | `feat/claude` | `main` |
| 5 — Weekly Summary | `feat/summary` | `main` |

Each phase is a clean branch off `main`. Complete, test, PR, merge before starting the next.

---

## Phase 2 — Composio Foundation

**Branch:** `feat/composio` (already checked out)
**What this phase produces:** `src/lib/composio.ts` wired and verified. Two pre-existing files fixed (config cache removed, blockers route updated). All Composio credentials in place.

---

### 2.1 — [YOU] Composio Account Setup (~30 min)

1. Sign up at [platform.composio.dev](https://platform.composio.dev)
2. From the dashboard, copy your **API key** → you'll need it as `COMPOSIO_API_KEY`
3. Connect GitHub, Linear, and Slack using Composio's **default credentials** (no custom OAuth app needed):

   For each platform:
   - In the Composio dashboard, find the integration (GitHub / Linear / Slack)
   - Do **NOT** toggle "Use your own developer credentials" — leave it off
   - Click **Connect account**
   - When prompted for an External User ID, enter **`demo-user`**
   - Complete the OAuth authorization flow in the popup

4. After all three connections are established, verify they appear under the `demo-user` entity in the Composio dashboard

---

### 2.2 — [YOU] Run Prerequisite SQL in Supabase

Open your Supabase project → SQL Editor → run these two queries:

**Query 1 — Seed your connection ID into team_config:**
```sql
UPDATE team_config
SET composio_connection_id = 'demo-user'
WHERE id = (SELECT id FROM team_config LIMIT 1);
```

**Query 2 — Create the atomic blocked_items replacement function:**
```sql
CREATE OR REPLACE FUNCTION replace_blocked_items(new_items jsonb)
RETURNS void AS $$
BEGIN
  DELETE FROM blocked_items;
  INSERT INTO blocked_items (
    source, source_id, title, identifier, owner_name, engineer_id,
    source_url, blocked_reason, last_activity_at, synced_at
  )
  SELECT
    (item->>'source')::text,
    (item->>'source_id')::text,
    (item->>'title')::text,
    (item->>'identifier')::text,
    (item->>'owner_name')::text,
    (item->>'engineer_id')::uuid,
    (item->>'source_url')::text,
    (item->>'blocked_reason')::text,
    (item->>'last_activity_at')::timestamptz,
    now()
  FROM jsonb_array_elements(new_items) AS item;
END;
$$ LANGUAGE plpgsql;
```

Verify both ran without errors before moving on.

---

### 2.3 — [YOU] Add Environment Variables

Add to your `.env.local`:

```
COMPOSIO_API_KEY=        # from platform.composio.dev dashboard
ANTHROPIC_API_KEY=       # from console.anthropic.com — needed now so Phase 4 has no manual step
```

> The Composio connection ID goes in the DB (done in 2.2), not here.

---

### 2.4 — [US] Install Packages

```bash
npm install @composio/core @composio/vercel
```

---

### 2.5 — [US] Introduce Repository Layer + Fix `src/lib/config.ts`

Move all Supabase queries out of `src/lib/config.ts` into a dedicated `src/repositories/` layer. This separates SDK clients (`lib/`) from data access logic (`repositories/`), making each layer independently testable and scalable.

**Create `src/repositories/team.ts`** — moves `getTeamConfig()` and `getEngineers()` here. These are the only functions from `config.ts` worth keeping; they just become direct Supabase queries (cache removed — serverless instances don't share memory so the cache provided no real benefit).

**Create `src/repositories/metrics.ts`** — `getDashboardMetrics()` extracted from `api/dashboard/metrics/route.ts`.

**Create `src/repositories/blockers.ts`** — `getBlockedItems()` extracted from `api/dashboard/blockers/route.ts`. Uses the `get_blocked_items_with_staleness` RPC (created in step 2.6) instead of a raw `.select('*')`.

**Create `src/repositories/activity.ts`** — `getTeamActivity(sortBy, ascending)` extracted from `api/dashboard/activity/route.ts`.

**Update `src/lib/config.ts`** — strip all Supabase query code. Keep only static constants (e.g. `APP_NAME`).

**Update the three dashboard routes** — replace inline Supabase queries with calls to the new repository functions.

> All future imports of `getTeamConfig` and `getEngineers` use `@/repositories/team`, not `@/lib/config`.

---

### 2.6 — [US] Fix `src/app/api/dashboard/blockers/route.ts` — Live `stale_hours`

**File:** `src/app/api/dashboard/blockers/route.ts`

Currently orders by the stored `stale_hours DESC`. Since we no longer write `stale_hours` to the DB (the `replace_blocked_items` function doesn't insert it), we need to compute it live.

**What to change:**

Replace the simple `.select('*').order('stale_hours', { ascending: false })` with a raw SQL query that computes staleness on the fly:

```typescript
const { data, error } = await supabase.rpc('get_blocked_items_with_staleness');
```

And add a second SQL function in Supabase (add to the same SQL editor session from Step 2.2):

```sql
CREATE OR REPLACE FUNCTION get_blocked_items_with_staleness()
RETURNS TABLE (
  id uuid, source text, source_id text, title text, identifier text,
  owner_name text, engineer_id uuid, source_url text, blocked_reason text,
  last_activity_at timestamptz, synced_at timestamptz,
  stale_hours numeric
) AS $$
  SELECT
    id, source, source_id, title, identifier,
    owner_name, engineer_id, source_url, blocked_reason,
    last_activity_at, synced_at,
    ROUND(EXTRACT(EPOCH FROM (now() - last_activity_at)) / 3600, 1) AS stale_hours
  FROM blocked_items
  ORDER BY last_activity_at ASC NULLS LAST;
$$ LANGUAGE sql;
```

> ⚠️ Do NOT use `SELECT *` here — `blocked_items` has a stored `stale_hours` column that would conflict with the computed one, causing a duplicate column name error in Postgres.

> Run this SQL in Supabase before we write the code.

---

### 2.7 — [US] Write `src/lib/composio.ts`

**File:** `src/lib/composio.ts`

```typescript
import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";

// Single hardcoded user for the demo. Replace with real user ID in MVP.
const DEMO_USER_ID = "demo-user";

const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY,
  provider: new VercelProvider(),
});

// 30 curated tools exposed to Claude in agent mode (10 per platform).
// Declared before getChatTools() — const is not hoisted.
const CURATED_TOOL_SLUGS = [
  // Linear (10)
  "LINEAR_LIST_LINEAR_ISSUES",
  "LINEAR_GET_LINEAR_ISSUE",
  "LINEAR_LIST_LINEAR_STATES",
  "LINEAR_GET_ALL_LINEAR_TEAMS",
  "LINEAR_LIST_LINEAR_USERS",
  "LINEAR_GET_CYCLES_BY_TEAM_ID",
  "LINEAR_GET_CURRENT_USER",
  "LINEAR_LIST_LINEAR_PROJECTS",
  "LINEAR_RUN_QUERY_OR_MUTATION",
  "LINEAR_LIST_LINEAR_COMMENTS",
  // GitHub (10)
  // ⚠️ Verified slug (Test 2.A): correct name is GITHUB_LIST_PULL_REQUESTS, not GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY
  "GITHUB_LIST_PULL_REQUESTS",
  "GITHUB_GET_A_PULL_REQUEST",
  "GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST",
  "GITHUB_LIST_REVIEW_REQUESTS_FOR_A_PULL_REQUEST",
  "GITHUB_LIST_REPOSITORY_ACTIVITIES",
  "GITHUB_LIST_ORGANIZATION_MEMBERS",
  "GITHUB_GET_A_USER",
  "GITHUB_CHECK_IF_A_PULL_REQUEST_HAS_BEEN_MERGED",
  "GITHUB_LIST_REVIEW_COMMENTS_ON_A_PULL_REQUEST",
  "GITHUB_LIST_COMMITS_ON_A_PULL_REQUEST",
  // Slack (10)
  "SLACK_SEARCH_MESSAGES",
  "SLACK_FETCH_CONVERSATION_HISTORY",
  "SLACK_FETCH_MESSAGE_THREAD_FROM_A_CONVERSATION",
  "SLACK_RETRIEVE_MESSAGE_PERMALINK_URL",
  "SLACK_RETRIEVE_DETAILED_USER_INFORMATION",
  "SLACK_LIST_ALL_CHANNELS",
  "SLACK_LIST_ALL_USERS",
  "SLACK_FIND_USERS",
  "SLACK_RETRIEVE_CONVERSATION_INFORMATION",
  "SLACK_LIST_MEMBERS_IN_CONVERSATION",
];

// Agent mode — returns Vercel AI SDK-compatible tool definitions for Claude
export async function getChatTools() {
  const session = await composio.create(DEMO_USER_ID);
  return session.tools({
    toolkits: ["GITHUB", "LINEAR", "SLACK"],
    actions: CURATED_TOOL_SLUGS,
  });
}

// Typed params for all tools used in direct mode (cron + summary).
// Agent mode (chatbot) is untyped — Claude constructs params from natural language.
// ⚠️ Verified (Test 2.A): tool slug is GITHUB_LIST_PULL_REQUESTS (not GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY)
type DirectToolParams = {
  GITHUB_LIST_PULL_REQUESTS: {
    owner: string;
    repo: string;
    state: "open" | "closed" | "all";
  };
  GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST: {
    owner: string;
    repo: string;
    pullNumber: number;
  };
  // GITHUB_LIST_REVIEW_REQUESTS_FOR_A_PULL_REQUEST does NOT exist in Composio.
  // Use GITHUB_GET_A_PULL_REQUEST instead — its response includes requested_reviewers[].
  LINEAR_LIST_LINEAR_STATES: { team_id: string }; // snake_case verified
  LINEAR_LIST_LINEAR_ISSUES: { team_id: string; filter?: Record<string, unknown> }; // snake_case verified
  LINEAR_GET_CYCLES_BY_TEAM_ID: { team_id: string }; // snake_case verified; returns data.items[]
  // LINEAR_LIST_LINEAR_COMMENTS does NOT exist in Composio.
  // Use LINEAR_GET_LINEAR_ISSUE instead — response includes comments.
  LINEAR_GET_LINEAR_ISSUE: { issue_id: string }; // snake_case verified
  SLACK_SEARCH_MESSAGES: { query: string; count?: number; channel_ids?: string[] };
  // ⚠️ MUST pass count: 20 — default returns only 1 result despite total being higher
  // ⚠️ MUST pass channel_ids: config.slack_channel_ids — otherwise DMs pollute results
  // Response: data.messages.matches[] (not data.messages directly)
  SLACK_FETCH_CONVERSATION_HISTORY: { channel: string; limit?: number }; // param is "channel" not "channelId"
};

// Direct mode — typed execution for cron + summary use
// ⚠️ entityId comes from team_config.composio_connection_id — do NOT hardcode
// ⚠️ Response shape: { data: { <tool_specific_key>: [...] }, successful: bool }
//    e.g. GITHUB_LIST_PULL_REQUESTS → result.data.pull_requests
//         LINEAR_LIST_LINEAR_ISSUES → result.data.issues (verify when implementing)
export async function executeTool<K extends keyof DirectToolParams>(
  toolSlug: K,
  params: DirectToolParams[K],
  entityId: string,
): Promise<unknown> {
  return composio.tools.execute(toolSlug, {
    userId: entityId,
    arguments: params as Record<string, unknown>,
    dangerouslySkipVersionCheck: true,
  });
}
```

---

### 🧪 Test 2.A — Verify Composio Connection

We'll create a **temporary** test route, verify it works, then delete it before committing.

**Create `src/app/api/test/composio/route.ts`:**

```typescript
import { NextResponse } from 'next/server';
import { executeTool } from '@/lib/composio';
import { getTeamConfig } from '@/repositories/team';

export async function GET() {
  const config = await getTeamConfig();
  const result = await executeTool('GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY', {
    owner: config.github_org,
    repo: config.github_repos[0],
    state: 'open',
  });
  return NextResponse.json({ ok: true, prCount: (result as any[]).length });
}
```

**Steps:**
1. Run `npm run dev`
2. Open `http://localhost:3000/api/test/composio` in your browser
3. ✅ Expect: `{ "ok": true, "prCount": <some number> }`
4. ❌ If you see an auth error: check `COMPOSIO_API_KEY` in `.env.local` and that your GitHub account is connected in Composio
5. ❌ If `prCount` is 0: check that `team_config.github_repos` and `github_org` are seeded correctly in Supabase

**After verification:** delete `src/app/api/test/` entirely before committing.

---

### ✅ Commit & Merge — Phase 2

```bash
git add src/lib/composio.ts src/lib/config.ts \
        src/repositories/team.ts src/repositories/metrics.ts \
        src/repositories/blockers.ts src/repositories/activity.ts \
        src/app/api/dashboard/metrics/route.ts \
        src/app/api/dashboard/blockers/route.ts \
        src/app/api/dashboard/activity/route.ts
git commit -m "feat(composio): wire SDK client, introduce repository layer, and fix dashboard routes"
git push origin feat/composio
```

Then open a PR from `feat/composio` → `main`, get it merged before starting Phase 3.

---

## Phase 3 — Inngest Infrastructure + Data Pipeline

**Branch:** `feat/inngest` (create fresh off `main` after Phase 2 merged)
```bash
git checkout main && git pull && git checkout -b feat/inngest
```

**What this phase produces:** The full 15-minute cron pipeline — Inngest wired, all services implemented, data flowing from GitHub/Linear into Supabase cache tables.

**Dependency order within this phase (do not reorder):**
`client.ts` → `api/inngest/route.ts` → services → repositories (write methods) → `dashboard-sync.ts`

> **Repository rule:** All Supabase writes in Inngest functions go through `src/repositories/` — do not import `supabase` directly in `inngest/` files.

---

### 3.1 — [YOU] Inngest Account Setup (~15 min)

1. Sign up at [app.inngest.com](https://app.inngest.com)
2. Create a new app
3. From the Inngest dashboard → your app → **Event Keys** tab → copy the Event Key
4. From **Signing Keys** tab → copy the Signing Key
5. If deploying to Vercel: install the Inngest Vercel integration (it auto-injects the keys as env vars in your Vercel project). For local dev, continue to Step 3.2.

---

### 3.2 — [YOU] Add Environment Variables

Add to `.env.local`:

```
INNGEST_EVENT_KEY=       # from app.inngest.com → your app → Event Keys
INNGEST_SIGNING_KEY=     # from app.inngest.com → your app → Signing Keys
```

---

### 3.3 — [US] Install Package

```bash
npm install inngest
```

---

### 3.4 — [US] Write `src/inngest/client.ts`

**File:** `src/inngest/client.ts`

Tiny file — just initialises the Inngest client:

```typescript
import { Inngest } from "inngest";

export const inngest = new Inngest({ id: "sevino" });
```

The `id: "sevino"` is the app identifier that appears in the Inngest dashboard.

---

### 3.5 — [US] Write `src/app/api/inngest/route.ts`

**File:** `src/app/api/inngest/route.ts`

The Inngest serve endpoint. This is the HTTP handler that Inngest calls to register your functions and trigger them. **At this point we only register `dashboardSync` — `generateSummary` gets added in Phase 5.**

```typescript
import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { dashboardSync } from "@/inngest/dashboard-sync";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [dashboardSync],
});
```

> This file imports `dashboardSync` which doesn't exist yet — that's fine, TypeScript will error until we write it in Step 3.10. We write this now so the dependency is clear; the build will pass once all files exist.

---

### 3.6 — [US] Write `src/services/engineers.ts`

**File:** `src/services/engineers.ts`

Pure functions — no I/O. Takes the engineer list from Supabase (already loaded) and resolves identities. Used by the cron to map GitHub usernames / Linear user IDs → the canonical engineer display name.

**Exports:**

```typescript
// Returns the Engineer whose github_username matches, or null
export function resolveEngineerByGithub(
  githubUsername: string,
  engineers: Engineer[]
): Engineer | null

// Returns the Engineer whose linear_user_id matches, or null
export function resolveEngineerByLinear(
  linearUserId: string,
  engineers: Engineer[]
): Engineer | null

// Returns the Engineer whose slack_user_id matches, or null
export function resolveEngineerBySlack(
  slackUserId: string,
  engineers: Engineer[]
): Engineer | null
```

All three follow the same pattern: `engineers.find(e => e.field === value) ?? null`. Simple array lookup — no async.

---

### 3.7 — [US] Write `src/services/blockers.ts`

**File:** `src/services/blockers.ts`

Pure functions that detect blocked items from raw Composio API responses. Returns rows ready to be inserted into `blocked_items`.

**Exports:**

```typescript
// A PR is stale if it's open AND the most recent review (or PR creation if no reviews)
// was more than staleThresholdHours ago.
// reviews[i] is the reviews array for openPRs[i] — parallel arrays, same index.
export function detectStalePRs(
  openPRs: any[],
  reviews: any[][],
  staleThresholdHours: number,
  engineers: Engineer[]
): Omit<BlockedItem, 'id' | 'synced_at'>[]

// A ticket is blocked if its state matches a Linear state with type "started"
// AND the state name contains "blocked" (case-insensitive), or the state is
// explicitly categorised as blocked in Linear.
export function detectBlockedTickets(
  issues: any[],
  linearStates: any[],
  engineers: Engineer[]
): Omit<BlockedItem, 'id' | 'synced_at'>[]
```

**Key logic notes:**
- `detectStalePRs`: for each open PR at index `i`, use `reviews[i]` to find its reviews. The "last activity" is `max(pr.updated_at, latest_review.submitted_at)`. If `now - last_activity > threshold`, it's stale.
- `detectBlockedTickets`: call `linearStates.find(s => s.name.toLowerCase().includes('blocked'))` to get the blocked state ID. Filter issues where `issue.state.id === blockedStateId`.
- Both functions use `resolveEngineerByGithub` / `resolveEngineerByLinear` from `engineers.ts` to populate `owner_name` and `engineer_id`.

---

### 3.8 — [US] Write `src/services/dashboard.ts`

**File:** `src/services/dashboard.ts`

Pure functions that aggregate raw Composio data into the shape needed for `dashboard_metrics` and `team_activity`.

**Exports:**

```typescript
// Counts PRs merged this week vs last week across all repos.
// "This week" = Mon 00:00 → Sun 23:59 of the current week (UTC).
export function aggregatePRCounts(prsByRepo: any[][]): {
  prs_merged_this_week: number;
  prs_merged_last_week: number;
}

// Counts Linear issues moved to Done this week vs last week.
// Finds the "done" state ID from linearStates (type === "completed").
export function aggregateTicketCounts(
  issues: any[],
  linearStates: any[]
): {
  tickets_completed_this_week: number;
  tickets_completed_last_week: number;
}

// Returns 'up' if thisWeek > lastWeek, 'down' if less, 'flat' if equal.
export function computeTrend(
  thisWeek: number,
  lastWeek: number
): 'up' | 'down' | 'flat'

// One row per engineer: count their open PRs + open tickets + last activity.
export function buildTeamActivity(
  openPRs: any[],
  openIssues: any[],
  engineers: Engineer[]
): Omit<TeamActivity, 'id' | 'synced_at'>[]

// Adds prs_percentage_change and tickets_percentage_change to a DashboardMetrics row.
// Used by api/dashboard/metrics/route.ts to avoid business logic in the HTTP layer.
export function enrichMetrics(data: DashboardMetrics): DashboardMetrics & {
  prs_percentage_change: number | null;
  tickets_percentage_change: number | null;
}

// Adds status: 'active' | 'idle' to each TeamActivity row based on last_activity_at.
// "Active" = last activity within the past hour. Used by api/dashboard/activity/route.ts.
export const ACTIVE_THRESHOLD_MS = 60 * 60 * 1000;
export function enrichTeamActivity(
  rows: TeamActivity[]
): (TeamActivity & { status: 'active' | 'idle' })[]
```

**Key logic notes:**
- "This week" boundaries: use `startOfWeek` / `endOfWeek` (Monday-based). You can compute this with plain Date arithmetic — no date library needed.
- A PR counts as "merged this week" if `pr.merged_at` falls within this week's range and `pr.state === 'closed'` with a merge commit.
- `buildTeamActivity`: group open PRs by `pr.user.login`, resolve to engineer via `resolveEngineerByGithub`. Group open issues by `issue.assignee.id`, resolve via `resolveEngineerByLinear`. Merge into one row per engineer.
- `enrichMetrics`: percentage change is `null` if `lastWeek === 0` (avoid divide-by-zero).
- `enrichTeamActivity`: compare `Date.now() - new Date(row.last_activity_at).getTime()` against `ACTIVE_THRESHOLD_MS`.

**Also update these two existing routes once `services/dashboard.ts` exists:**
- `src/app/api/dashboard/metrics/route.ts` — replace inline percentage math with `enrichMetrics(data)`
- `src/app/api/dashboard/activity/route.ts` — replace inline status map with `enrichTeamActivity(data)`

Add both files to the Phase 3 commit.

---

### 🧪 Test 3.A — Verify Services Logic

Before wiring services into the cron, verify the logic works against real data. Create a temporary test route:

**Create `src/app/api/test/services/route.ts`:**

```typescript
import { NextResponse } from 'next/server';
import { executeTool } from '@/lib/composio';
import { getTeamConfig, getEngineers } from '@/repositories/team';
import { detectStalePRs } from '@/services/blockers';
import { aggregatePRCounts, computeTrend } from '@/services/dashboard';

export async function GET() {
  const config = await getTeamConfig();
  const engineers = await getEngineers();

  const [allPRs, linearStates] = await Promise.all([
    executeTool('GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY', {
      owner: config.github_org,
      repo: config.github_repos[0],
      state: 'all',
    }),
    executeTool('LINEAR_LIST_LINEAR_STATES', { teamId: config.linear_team_id }),
  ]);

  const counts = aggregatePRCounts([allPRs as any[]]);
  const trend = computeTrend(counts.prs_merged_this_week, counts.prs_merged_last_week);

  const openPRs = (allPRs as any[]).filter(pr => pr.state === 'open');
  const stalePRs = detectStalePRs(openPRs, [], config.stale_pr_hours, engineers);

  return NextResponse.json({ counts, trend, stalePRsCount: stalePRs.length });
}
```

**Steps:**
1. Run `npm run dev`
2. Open `http://localhost:3000/api/test/services`
3. ✅ Expect: a JSON object with `counts`, `trend` (`'up'`/`'down'`/`'flat'`), and `stalePRsCount`
4. ✅ Sanity check: `counts.prs_merged_this_week` should roughly match what you'd expect from your actual repo this week
5. ❌ If counts are wrong: check the date range logic in `aggregatePRCounts` — log `pr.merged_at` values to inspect

**Delete `src/app/api/test/` after verification.**

---

### 3.9 — [US] Extend Repositories with Write Methods

Add write methods to the three existing repository files so `dashboard-sync.ts` never imports `supabase` directly.

**`src/repositories/metrics.ts`** — add:
```typescript
export async function updateDashboardMetrics(
  metrics: Omit<DashboardMetrics, 'id' | 'synced_at'>
): Promise<void> {
  const { data: existing } = await supabase.from('dashboard_metrics').select('id').single();
  const { error } = await supabase
    .from('dashboard_metrics')
    .update({ ...metrics, synced_at: new Date().toISOString() })
    .eq('id', existing!.id);
  if (error) throw new Error(`Failed to update dashboard metrics: ${error.message}`);
}
```

**`src/repositories/blockers.ts`** — add:
```typescript
export async function replaceBlockedItems(
  items: Omit<BlockedItem, 'id' | 'synced_at'>[]
): Promise<void> {
  const { error } = await supabase.rpc('replace_blocked_items', { new_items: items });
  if (error) throw new Error(`Failed to replace blocked items: ${error.message}`);
}
```

**`src/repositories/activity.ts`** — add:
```typescript
export async function upsertTeamActivity(
  rows: Omit<TeamActivity, 'id' | 'synced_at'>[]
): Promise<void> {
  for (const row of rows) {
    const { error } = await supabase
      .from('team_activity')
      .upsert({ ...row, synced_at: new Date().toISOString() }, { onConflict: 'engineer_id' });
    if (error) throw new Error(`Failed to upsert team activity: ${error.message}`);
  }
}
```

---

### 3.10 — [US] Write `src/inngest/dashboard-sync.ts`

**File:** `src/inngest/dashboard-sync.ts`

The 15-minute cron. Two Inngest steps (Gather → Write).

```typescript
import { inngest } from "@/inngest/client";
import { executeTool } from "@/lib/composio";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { updateDashboardMetrics } from "@/repositories/metrics";
import { replaceBlockedItems } from "@/repositories/blockers";
import { upsertTeamActivity } from "@/repositories/activity";
import { detectStalePRs, detectBlockedTickets } from "@/services/blockers";
import { aggregatePRCounts, aggregateTicketCounts, computeTrend, buildTeamActivity } from "@/services/dashboard";

export const dashboardSync = inngest.createFunction(
  { id: "dashboard-sync" },
  { cron: "*/15 * * * *" },
  async ({ step }) => {

    // Step 1: Gather — all external calls, parallel where possible
    const data = await step.run("gather-external-data", async () => {
      const config = await getTeamConfig();
      const engineers = await getEngineers();

      // GitHub PRs (all repos) + Linear states + Linear issues — all independent, run in parallel
      const [prsByRepo, linearStates, linearIssues] = await Promise.all([
        Promise.all(
          config.github_repos.map((repo) =>
            executeTool("GITHUB_LIST_PULL_REQUESTS", {
              owner: config.github_org,
              repo,
              state: "all",
            })
          )
        ),
        executeTool("LINEAR_LIST_LINEAR_STATES", { teamId: config.linear_team_id }),
        executeTool("LINEAR_LIST_LINEAR_ISSUES",  { teamId: config.linear_team_id }),
      ]);

      // Reviews depend on the PR list — fetch sequentially after
      const openPRs = (prsByRepo as any[][]).flat().filter((pr) => pr.state === "open");
      const reviews = await Promise.all(
        openPRs.map((pr) =>
          executeTool("GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST", {
            owner: config.github_org,
            repo: pr.head.repo.name,
            pullNumber: pr.number,
          })
        )
      );

      return { config, engineers, prsByRepo, linearStates, linearIssues, reviews, openPRs };
    });

    // Step 2: Aggregate + Write — pure TypeScript + Supabase, no external calls
    await step.run("aggregate-and-write", async () => {
      const { config, engineers, prsByRepo, linearStates, linearIssues, reviews, openPRs } = data;

      // All business logic lives in src/services/ — this function is the orchestrator only
      const prMetrics = aggregatePRCounts(prsByRepo as any[][]);
      const ticketMetrics = aggregateTicketCounts(linearIssues as any[], linearStates as any[]);
      const prTrend = computeTrend(prMetrics.prs_merged_this_week, prMetrics.prs_merged_last_week);
      const ticketTrend = computeTrend(ticketMetrics.tickets_completed_this_week, ticketMetrics.tickets_completed_last_week);
      const metrics = { ...prMetrics, ...ticketMetrics, pr_trend: prTrend, ticket_trend: ticketTrend };
      const blockers = [
        ...detectStalePRs(openPRs as any[], reviews as any[][], config.stale_pr_hours, engineers),
        ...detectBlockedTickets(linearIssues as any[], linearStates as any[], engineers),
      ];
      // Filter to open issues only — linearIssues contains ALL issues (open + completed + cancelled).
      // Linear states with type "completed" or "canceled" are terminal; everything else is open.
      const terminalStateIds = new Set(
        (linearStates as any[])
          .filter((s) => s.type === "completed" || s.type === "canceled")
          .map((s) => s.id)
      );
      const openIssues = (linearIssues as any[]).filter((i) => !terminalStateIds.has(i.state.id));
      const activity = buildTeamActivity(openPRs as any[], openIssues, engineers);

      // Write to Supabase via repositories — no direct supabase calls in Inngest functions
      await updateDashboardMetrics({ ...metrics, blocked_count: blockers.length });
      // Atomic: DELETE + INSERT in a single transaction — table is never empty mid-write
      await replaceBlockedItems(blockers);
      await upsertTeamActivity(activity);
    });
  }
);
```

---

### 🧪 Test 3.B — Full Cron Cycle via Inngest Dev Server

This test runs the real cron end-to-end and verifies Supabase is populated.

**You need two terminals:**

Terminal 1 — Next.js dev server:
```bash
npm run dev
```

Terminal 2 — Inngest dev server:
```bash
npx inngest-cli@latest dev
```

**Steps:**
1. Open `http://localhost:8288` — this is the Inngest dev UI
2. You should see your `sevino` app and `dashboard-sync` function listed
3. Click **Invoke** on `dashboard-sync` to trigger it manually (no need to wait 15 min)
4. Watch the run in the Inngest UI — each step will show as it completes
5. ✅ Step 1 (gather) should complete in ~5–15s depending on your repo size
6. ✅ Step 2 (write) should complete in ~1–2s
7. Go to Supabase → Table Editor → check each table:
   - `dashboard_metrics`: should have 1 row with non-zero counts and a recent `synced_at`
   - `blocked_items`: should have rows if any PRs are stale or tickets are blocked
   - `team_activity`: should have one row per engineer

**Checking the dashboard UI:**
8. Open `http://localhost:3000` in the browser
9. ✅ The dashboard stat cards should now show real numbers (not zeros)
10. ✅ The blockers list should show real items
11. ✅ The team activity table should show your engineers

❌ If Step 1 fails: check the Inngest UI for the error. Common causes: wrong `github_org`/`github_repos` in `team_config`, Composio connection not authorised.
❌ If Step 2 fails: the gather data was captured — Inngest will retry from Step 2 automatically. Check Supabase error in the step output.

---

### ✅ Commit & Merge — Phase 3

```bash
git add src/inngest/client.ts src/inngest/dashboard-sync.ts \
        src/app/api/inngest/route.ts \
        src/services/engineers.ts src/services/blockers.ts src/services/dashboard.ts \
        src/repositories/metrics.ts src/repositories/blockers.ts src/repositories/activity.ts \
        src/app/api/dashboard/metrics/route.ts src/app/api/dashboard/activity/route.ts
git commit -m "feat(inngest): wire cron pipeline — inngest client, dashboard-sync, services, and repository write methods"
git push origin feat/inngest
```

Open PR `feat/inngest` → `main`, merge before starting Phase 4.

---

## Phase 4 — Claude + Chat

**Branch:** `feat/claude` (create off `main` after Phase 3 merged)
```bash
git checkout main && git pull && git checkout -b feat/claude
```

**What this phase produces:** A working streaming chat endpoint. Users can ask questions about their team data and Claude will call Composio tools to answer in real time.

**No new manual steps** — `ANTHROPIC_API_KEY` was added to `.env.local` in Phase 2.

---

### 4.1 — [US] Install Packages

```bash
npm install ai @ai-sdk/anthropic
```

---

### 4.2 — [US] Write `src/lib/ai.ts`

**File:** `src/lib/ai.ts`

Initialises the Claude provider via the Vercel AI SDK. Everything that calls Claude imports from here.

```typescript
import { createAnthropic } from "@ai-sdk/anthropic";

export const MODEL_ID = "claude-sonnet-4-6";

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export const claude = anthropic(MODEL_ID);
```

That's the whole file. `claude` is the model instance passed to `streamText()` and `generateObject()`.

---

### 4.3 — [US] Write `src/types/schemas.ts`

**File:** `src/types/schemas.ts`

Zod schemas used for request validation and Claude's `generateObject()`. We define `ChatMessageSchema` now. `WeeklyReportSchema` gets added in Phase 5.

```typescript
import { z } from "zod";

export const ChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

// Named RequestMessage (not ChatMessage) to avoid collision with the ChatMessage
// interface in src/types/database.ts, which has a wider shape (toolCalls, sources).
// RequestMessage = what the client sends in. ChatMessage (database.ts) = what gets stored.
export type RequestMessage = z.infer<typeof ChatMessageSchema>;
```

---

### 4.4 — [US] Write `src/repositories/chat.ts`

**File:** `src/repositories/chat.ts`

```typescript
import { supabase } from '@/lib/supabase';
import type { ChatMessage } from '@/types/database';

export async function createChatSession(): Promise<string> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ messages: [], message_count: 0 })
    .select('id')
    .single();
  if (error) throw new Error(`Failed to create chat session: ${error.message}`);
  return data.id;
}

export async function updateChatSession(
  sessionId: string,
  messages: ChatMessage[]
): Promise<void> {
  const { error } = await supabase
    .from('chat_sessions')
    .update({
      messages,
      message_count: messages.length,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sessionId);
  if (error) throw new Error(`Failed to update chat session: ${error.message}`);
}
```

---

### 4.5 — [US] Write `src/app/api/chat/route.ts`

**File:** `src/app/api/chat/route.ts`

The streaming chat endpoint.

**Key structure:**

```typescript
import { streamText } from "ai";
import type { CoreMessage } from "ai";
import { NextRequest } from "next/server";
import { z } from "zod";
import { claude } from "@/lib/ai";
import { getChatTools } from "@/lib/composio";
import { getTeamConfig } from "@/repositories/team";
import { createChatSession, updateChatSession } from "@/repositories/chat";
import { ChatMessageSchema } from "@/types/schemas";
import type { ChatMessage } from "@/types/database";

const RequestSchema = z.object({
  messages: z.array(ChatMessageSchema),
  sessionId: z.string().uuid().nullable(),
});

export async function POST(req: NextRequest) {
  const { messages, sessionId } = RequestSchema.parse(await req.json());

  // Load tools and team context in parallel
  const [tools, config] = await Promise.all([getChatTools(), getTeamConfig()]);

  // Create session row first so we have the ID to return in a header
  const currentSessionId = sessionId ?? await createChatSession();

  const result = streamText({
    model: claude,
    tools,
    maxSteps: 10,
    system: `You are an engineering intelligence assistant for the ${config.linear_team_name ?? "engineering"} team.
You have access to tools that can query GitHub, Linear, and Slack in real time.
Always cite the source URL when referencing a specific PR, ticket, or message.
Today's date is ${new Date().toISOString().split('T')[0]}.`,
    // Cast required: Zod infers role as 'user' | 'assistant' (union) but streamText
    // expects CoreMessage[] which is a discriminated union with exact role literals.
    messages: messages as CoreMessage[],
    onFinish: async ({ response }) => {
      // Cast to database ChatMessage[] — response.messages from the AI SDK
      // has a wider type but the shape is compatible for storage.
      const allMessages = [...messages, ...response.messages] as ChatMessage[];
      await updateChatSession(currentSessionId, allMessages);
    },
  });

  // Pass the session ID as a header option — do NOT call response.headers.set()
  // after the fact, as Response.headers is immutable once constructed.
  return result.toDataStreamResponse({
    headers: { "X-Session-ID": currentSessionId },
  });
}
```

---

### 🧪 Test 4.A — Verify Chat API

**Test 1 — New session (no sessionId):**
```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "How many open PRs do we have right now?"}], "sessionId": null}' \
  --no-buffer
```

✅ Expect:
- Response streams back token by token (you'll see text appearing)
- Claude calls `GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY` (visible as a tool call in the stream)
- Final answer mentions a number of open PRs
- Response header `X-Session-ID` contains a UUID — copy it for Test 2

❌ If you get a 500: check `ANTHROPIC_API_KEY` is set and `COMPOSIO_API_KEY` is valid.

**Test 2 — Follow-up message (existing sessionId):**
```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "How many open PRs do we have right now?"}, {"role": "assistant", "content": "<paste the response from Test 1>"}, {"role": "user", "content": "Which one has been open the longest?"}], "sessionId": "<paste the UUID from Test 1 header>"}' \
  --no-buffer
```

✅ Expect: Claude answers the follow-up without re-querying unnecessarily.

**Test 3 — Verify session persisted:**
- Open Supabase → Table Editor → `chat_sessions`
- ✅ Should have a row with the UUID from Test 1 and a non-empty `messages` array

---

### ✅ Commit & Merge — Phase 4

```bash
git add src/lib/ai.ts src/types/schemas.ts src/repositories/chat.ts src/app/api/chat/route.ts
git commit -m "feat(claude): wire chat API with streaming, Composio tools, and session persistence"
git push origin feat/claude
```

Open PR `feat/claude` → `main`, merge before starting Phase 5.

---

## Phase 5 — Weekly Summary

**Branch:** `feat/summary` (create off `main` after Phase 4 merged)
```bash
git checkout main && git pull && git checkout -b feat/summary
```

**What this phase produces:** The full summary generation pipeline — Claude synthesises a 4-section weekly report from live Composio data, stored in Supabase and pollable via API.

**Dependency order (do not reorder):** 5.1 schemas.ts → 5.2 services/summary.ts → 5.3 repositories/reports.ts → 5.4 generate-summary.ts → 5.5 update api/inngest/route.ts → 5.6 api/summary/route.ts

---

### 5.1 — [US] Update `src/types/schemas.ts` — Add `WeeklyReportSchema`

**File:** `src/types/schemas.ts` (add to existing file)

```typescript
export const WeeklyReportSchema = z.object({
  whatShipped: z.array(z.object({
    title: z.string(),
    owner: z.string(),
    sourceUrl: z.string(),
    type: z.enum(["pr", "ticket"]),
  })),
  whatsBlocked: z.array(z.object({
    title: z.string(),
    owner: z.string(),
    reason: z.string(),
    sourceUrl: z.string(),
    staleHours: z.number().optional(),
  })),
  keyRisks: z.array(z.object({
    description: z.string(),
    evidence: z.string(),
    severity: z.enum(["high", "medium", "low"]),
  })),
  nextPriorities: z.array(z.object({
    title: z.string(),
    rationale: z.string(),
    sourceUrl: z.string().optional(),
  })),
});

// Named WeeklyReportOutput (not WeeklyReport) to avoid collision with the WeeklyReport
// interface in src/types/database.ts. Use this type when you need the inferred Zod type.
export type WeeklyReportOutput = z.infer<typeof WeeklyReportSchema>;
```

This schema is passed directly to `generateObject()` — Claude will return JSON that conforms to it.

---

### 5.2 — [US] Write `src/services/summary.ts`

**File:** `src/services/summary.ts`

Three exports used by `generate-summary.ts`:

**`buildSummarySystemPrompt(config)`** — builds the Claude system prompt:
```typescript
export function buildSummarySystemPrompt(config: TeamConfig): string {
  return `You are an engineering intelligence assistant generating a weekly summary for the ${config.linear_team_name ?? "engineering"} team at ${config.github_org}.
Your output must be structured, factual, and grounded in the data provided.
Focus on what actually happened, what is blocked, what risks exist, and what should be prioritised next week.
Do not invent data. If information is missing, note the gap rather than guessing.`;
}
```

**`getReportingPeriod()`** — returns the current week's Mon–Sun date range (UTC):
```typescript
export function getReportingPeriod(): { start: Date; end: Date; label: string } {
  // Compute Monday 00:00 UTC of the current week and Sunday 23:59 UTC.
  // label = human date range only, e.g. "March 10–16, 2026"
  // Sprint info (e.g. "Sprint 23 — 3 days remaining") is NOT computed here
  // because it requires linearCycles data. formatGatheredData() appends
  // sprint context to the label using linearCycles.
}
```

**`formatGatheredData(data)`** — serialises all gathered Composio data into a structured prompt string that Claude can reason over:
```typescript
export function formatGatheredData(data: {
  prsByRepo: any[][];
  linearStates: any[];
  linearIssues: any[];
  linearCycles: any;
  slackMessages: any;
  openPRs: any[];
  reviews: any[][];            // reviews[i] = submitted reviews for openPRs[i]
  reviewRequests: any[][];     // reviewRequests[i] = pending review requests for openPRs[i]
  blockedIssues: any[];        // Linear issues currently in "Blocked" state
  blockedComments: any[][];    // blockedComments[i] = comments for blockedIssues[i]
  engineers: Engineer[];
  config: TeamConfig;
  period: { start: Date; end: Date; label: string };
}): string
```

The formatter pre-computes everything so Claude only needs to analyze and write — not parse raw API responses. It uses `engineers[]` to resolve all identities to consistent display names.

**The output string should have these sections:**

```markdown
## Reporting Period
March 10–16, 2026 (Sprint 23 — 3 days remaining)
<!-- date range from getReportingPeriod(); sprint info appended by formatGatheredData() using linearCycles -->

## What Shipped This Week
PRs merged:
- "Add payment webhook" by Sarah Chen — merged Mar 12 (github.com/acme/api/pull/342)
- "Fix auth redirect" by John Doe — merged Mar 11 (github.com/acme/api/pull/340)
Tickets completed:
- ENG-38 "Stripe event handler" by Sarah Chen — completed Mar 12 (linear.app/acme/ENG-38)
Total: 4 PRs merged (↑ from 2 last week), 3 tickets completed (↓ from 5 last week)

## Sprint Progress
Sprint 23 (Mar 10–21): 12 issues total
- 4 completed (33%)
- 3 in progress
- 2 blocked
- 3 not started
At current pace (0.6/day), ~5 issues will carry over to next sprint.

## Blocked Items
ENG-42 "Payments integration" — Blocked, assigned to Sarah Chen
  Last comment (Mar 11, Sarah Chen): "Waiting on legal review of vendor contract — expected back Friday"
  Blocked for: 5 days
ENG-47 "SSO migration" — Blocked, assigned to John Doe
  Last comment (Mar 9, Mike L): "Depends on the infrastructure team deploying the new SAML endpoint"
  Blocked for: 7 days

## Open PRs Awaiting Review
PR #345 "Update dependency versions" by Sarah Chen — open 4 days
  Requested reviewers: John Doe (no response, 4 days)
  No reviews submitted
PR #348 "Add structured logging" by Mike L — open 1 day
  Reviews: Sarah Chen (approved), John Doe (changes requested)
  Pending: author needs to address feedback

## Per-Engineer Workload
Sarah Chen: 3 open PRs, 5 open tickets, last active 2h ago
  ⚠️ Has 0 pending review requests — but is waiting on John Doe for PR #345
John Doe: 1 open PR, 2 open tickets, last active 1 day ago
  ⚠️ Has 2 pending review requests he hasn't addressed (PR #345 — 4 days, PR #351 — 2 days)
Mike L: 2 open PRs, 3 open tickets, last active 3h ago

## Slack Signals (risk-related messages this week)
- #engineering Mar 11: "payments API is blocked on vendor response" (Sarah Chen)
- #engineering Mar 13: "deploy pipeline failed twice today, investigating" (Mike L)
```

**Key design decisions for the formatter:**

1. **Do the math, don't make Claude do it** — pre-compute "4 days waiting", "33% complete", "↑ from 2 last week" instead of giving Claude raw timestamps
2. **Resolve all identities** — use `engineers[]` so every name is the `display_name` from the DB, consistent across GitHub/Linear/Slack
3. **Include the most recent comment on each blocked ticket** — not all comments, just the latest one (most likely to explain the current state of the blocker)
4. **Flag review bottlenecks explicitly** — "John Doe has 2 pending review requests he hasn't addressed" is what the EM needs to act on
5. **Show sprint pace math** — "at current pace, ~5 issues will carry over" is the most actionable sprint insight
6. **Keep it text, not JSON** — Claude reasons better over structured markdown than nested JSON objects

---

### 5.3 — [US] Write `src/repositories/reports.ts`

**File:** `src/repositories/reports.ts`

```typescript
import { supabase } from '@/lib/supabase';
import type { WeeklyReport } from '@/types/database';

export async function createWeeklyReport(
  reportingPeriodStart: Date,
  reportingPeriodEnd: Date
): Promise<string> {
  const { data, error } = await supabase
    .from('weekly_reports')
    .insert({
      status: 'generating',
      reporting_period_start: reportingPeriodStart.toISOString(),
      reporting_period_end: reportingPeriodEnd.toISOString(),
    })
    .select('id')
    .single();
  if (error) throw new Error(`Failed to create weekly report: ${error.message}`);
  return data.id;
}

export async function updateWeeklyReport(
  reportId: string,
  updates: Partial<Pick<WeeklyReport, 'report_data' | 'status' | 'error_message' | 'generation_time_ms' | 'model_used'>>
): Promise<void> {
  const { error } = await supabase
    .from('weekly_reports')
    .update(updates)
    .eq('id', reportId);
  if (error) throw new Error(`Failed to update weekly report: ${error.message}`);
}

export async function getWeeklyReport(reportId: string): Promise<WeeklyReport> {
  const { data, error } = await supabase
    .from('weekly_reports')
    .select('*')
    .eq('id', reportId)
    .single();
  if (error) throw new Error(`Failed to get weekly report: ${error.message}`);
  return data;
}

export async function getLatestWeeklyReport(): Promise<WeeklyReport | null> {
  const { data, error } = await supabase
    .from('weekly_reports')
    .select('*')
    .eq('status', 'completed')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  if (error && error.code !== 'PGRST116') throw new Error(`Failed to get latest report: ${error.message}`);
  return data ?? null;
}
```

---

### 5.4 — [US] Write `src/inngest/generate-summary.ts`

**File:** `src/inngest/generate-summary.ts`

Three Inngest steps: Gather → Synthesize → Store. Triggered by the `summary/generate` event (fired from the API route in Step 5.6).

**Key structure:**

```typescript
import { inngest } from "@/inngest/client";
import { executeTool } from "@/lib/composio";
import { claude, MODEL_ID } from "@/lib/ai";
import { getTeamConfig, getEngineers } from "@/repositories/team";
import { updateWeeklyReport } from "@/repositories/reports";
import { generateObject } from "ai";
import { WeeklyReportSchema } from "@/types/schemas";
import { buildSummarySystemPrompt, getReportingPeriod, formatGatheredData } from "@/services/summary";

export const generateSummary = inngest.createFunction(
  {
    id: "generate-summary",
    // If any step fails after all retries, write the failure to Supabase.
    // This is what sets weekly_reports.status = 'failed' so the frontend stops polling.
    onFailure: async ({ event, error }) => {
      // onFailure receives a failure wrapper event — the original event is nested inside.
      const { reportId } = event.data.event.data;
      await updateWeeklyReport(reportId, { status: "failed", error_message: error.message });
    },
  },
  { event: "summary/generate" },
  async ({ event, step }) => {
    const { reportId, startedAt } = event.data;

    // Step 1: Gather all data (no LLM)
    // First batch runs in parallel (all independent), then per-PR data fetched (depends on PR list).
    const gathered = await step.run("gather-data", async () => {
      const config = await getTeamConfig();
      const engineers = await getEngineers();

      // Batch 1: all independent fetches in parallel
      const [prsByRepo, linearStates, linearIssues, linearCycles, slackMessages] =
        await Promise.all([
          Promise.all(
            config.github_repos.map((repo) =>
              executeTool("GITHUB_LIST_PULL_REQUESTS", {
                owner: config.github_org,
                repo,
                state: "all",
              })
            )
          ),
          executeTool("LINEAR_LIST_LINEAR_STATES", { team_id: config.linear_team_id }),
          executeTool("LINEAR_LIST_LINEAR_ISSUES",  { team_id: config.linear_team_id }),
          executeTool("LINEAR_GET_CYCLES_BY_TEAM_ID", { team_id: config.linear_team_id }),
          executeTool("SLACK_SEARCH_MESSAGES", {
            // date-filter to last 24h — EMs care about what's blocked NOW, not 3 weeks ago
            // channel_ids excludes DMs — engineers expect DMs to be private; legitimate
            // blockers are discussed in team channels anyway
            query: `blocked OR delayed OR risk OR at-risk after:${yesterday}`,
            count: 20,
            channel_ids: config.slack_channel_ids,  // seeded from onboarding; excludes DMs
          }),
        ]);

      // Batch 2: per-PR review data (depends on PR list from batch 1)
      const openPRs = (prsByRepo as any[][]).flat().filter((pr) => pr.state === "open");
      const [reviews, reviewRequests] = await Promise.all([
        // Who HAS reviewed each PR
        Promise.all(
          openPRs.map((pr) =>
            executeTool("GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST", {
              owner: config.github_org,
              repo: pr.head.repo.name,
              pullNumber: pr.number,
            })
          )
        ),
        // Who was REQUESTED to review but hasn't yet
        Promise.all(
          openPRs.map((pr) =>
            executeTool("GITHUB_LIST_REVIEW_REQUESTS_FOR_A_PULL_REQUEST", {
              owner: config.github_org,
              repo: pr.head.repo.name,
              pullNumber: pr.number,
            })
          )
        ),
      ]);

      // Batch 3: comments on blocked tickets only (explains WHY something is blocked)
      const blockedState = (linearStates as any[]).find(
        (s) => s.name.toLowerCase().includes("blocked")
      );
      const blockedIssues = blockedState
        ? (linearIssues as any[]).filter((i) => i.state?.id === blockedState.id)
        : [];
      const blockedComments = await Promise.all(
        blockedIssues.map((issue) =>
          executeTool("LINEAR_LIST_LINEAR_COMMENTS", { issueId: issue.id })
        )
      );

      return {
        config, engineers, prsByRepo, linearStates, linearIssues,
        linearCycles, slackMessages, openPRs, reviews, reviewRequests,
        blockedIssues, blockedComments,
      };
    });

    // Step 2: Claude generates the structured report
    const report = await step.run("synthesize-with-claude", async () => {
      const systemPrompt = buildSummarySystemPrompt(gathered.config);
      const period = getReportingPeriod();

      const { object } = await generateObject({
        model: claude,
        schema: WeeklyReportSchema,
        system: systemPrompt,
        prompt: formatGatheredData({ ...gathered, period }),
      });

      return object;
    });

    // Step 3: Store result in weekly_reports
    await step.run("store-result", async () => {
      await updateWeeklyReport(reportId, {
        report_data: report,
        status: "completed",
        model_used: MODEL_ID,
        generation_time_ms: Date.now() - startedAt,
      });
    });
  }
);
```

> **Error handling:** The `onFailure` callback runs once after all Inngest retries are exhausted for any step. It writes `status: 'failed'` and the error message to the `weekly_reports` row, which the frontend poll will detect and surface to the user. Without this, a failed run leaves the row stuck at `status: 'generating'` forever.

---

### 5.5 — [US] Update `src/app/api/inngest/route.ts` — Register `generateSummary`

**File:** `src/app/api/inngest/route.ts`

Add `generateSummary` to the serve call:

```typescript
import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { dashboardSync } from "@/inngest/dashboard-sync";
import { generateSummary } from "@/inngest/generate-summary";  // ← add

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [dashboardSync, generateSummary],  // ← add generateSummary
});
```

---

### 5.6 — [US] Write `src/app/api/summary/route.ts`

**File:** `src/app/api/summary/route.ts`

Two handlers:

**Imports:**
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { inngest } from '@/inngest/client';
import { getReportingPeriod } from '@/services/summary';
import { createWeeklyReport, getWeeklyReport, getLatestWeeklyReport } from '@/repositories/reports';
```

**`POST /api/summary`** — triggers generation:
```typescript
// 1. const period = getReportingPeriod()  (from services/summary.ts)
// 2. const reportId = await createWeeklyReport(period.start, period.end)
// 3. Fire the 'summary/generate' Inngest event with { reportId, startedAt: Date.now() }
// 4. Return { reportId } to the client immediately
```

**`GET /api/summary?id={reportId}`** — poll for status:
```typescript
// const report = await getWeeklyReport(reportId)
// Returns the full row including status ('generating' | 'completed' | 'failed')
// Client polls this every 2–3 seconds until status !== 'generating'
```

**`GET /api/summary`** (no query param) — fetch latest completed report:
```typescript
// const report = await getLatestWeeklyReport()
// Returns null if no completed report exists yet
```

---

### 🧪 Test 5.A — Verify Summary Generation

**Test 1 — Trigger generation:**
```bash
curl -X POST http://localhost:3000/api/summary \
  -H "Content-Type: application/json" \
  -d '{}'
```

✅ Expect: `{ "reportId": "<some-uuid>" }` returned immediately.
Copy the `reportId`.

**Test 2 — Poll for completion (run repeatedly every few seconds):**
```bash
curl http://localhost:3000/api/summary?id=<reportId>
```

✅ First few responses: `{ "status": "generating", ... }`
✅ After ~15–30 seconds: `{ "status": "completed", "report_data": { "whatShipped": [...], ... } }`
❌ If `status: "failed"`: check `error_message` field in the response and in the Inngest dev UI for which step failed

**Test 3 — Verify in Inngest UI:**
1. With `npx inngest-cli@latest dev` running, open `http://localhost:8288`
2. You should see the `generate-summary` function run with 3 steps
3. ✅ Each step shows as green/completed
4. ✅ Step 2 (synthesize) shows Claude's output

**Test 4 — Verify report structure:**
```bash
curl http://localhost:3000/api/summary
```
✅ Expect the latest completed report with all 4 sections populated: `whatShipped`, `whatsBlocked`, `keyRisks`, `nextPriorities`.

---

### ✅ Commit & Merge — Phase 5

```bash
git add src/types/schemas.ts \
        src/services/summary.ts \
        src/repositories/reports.ts \
        src/inngest/generate-summary.ts \
        src/app/api/inngest/route.ts \
        src/app/api/summary/route.ts
git commit -m "feat(summary): wire weekly summary generation — Inngest step function, summary service, and API routes"
git push origin feat/summary
```

Open PR `feat/summary` → `main`, merge.

---

## Phase 6 — End-to-End Verification

**Branch:** `main` (no new branch — this is just verification)
```bash
git checkout main && git pull && npm run dev
```

Run through all three user-facing flows in sequence:

---

### 6.1 — Full Cron → Dashboard Flow

1. With `npx inngest-cli@latest dev` running, invoke `dashboard-sync` manually from the Inngest UI
2. ✅ Both steps complete without error
3. Open `http://localhost:3000`
4. ✅ Stat cards show real PR/ticket counts with trend arrows
5. ✅ Blockers list shows real items (if any exist) with source links
6. ✅ Team activity table shows one row per engineer
7. ✅ "Last updated" badge shows a timestamp within the last minute

---

### 6.2 — Chat Multi-Turn Flow

1. Open `http://localhost:3000` and open the chat panel
2. Send: **"What PRs are waiting on review right now?"**
3. ✅ Claude streams back an answer citing specific PRs with links
4. Send a follow-up: **"Who opened the oldest one?"**
5. ✅ Claude resolves the reference from the previous answer without re-querying
6. Send: **"Are there any blocked Linear tickets?"**
7. ✅ Claude queries Linear and returns any blocked tickets

---

### 6.3 — Summary Generation Flow

1. Open `http://localhost:3000/summary`
2. Click the **Generate Weekly Summary** button
3. ✅ The button shows a loading state
4. ✅ After 15–30 seconds, the 4-section report renders
5. ✅ Each section has real content based on your team's actual data
6. ✅ Source links are clickable and go to the correct GitHub PRs / Linear tickets

---

## Files Produced — Complete List

| File | Phase |
|------|-------|
| `src/lib/composio.ts` | 2 |
| `src/lib/config.ts` (static constants only) | 2 |
| `src/repositories/team.ts` | 2 |
| `src/repositories/metrics.ts` | 2 |
| `src/repositories/blockers.ts` | 2 |
| `src/repositories/activity.ts` | 2 |
| `src/app/api/dashboard/blockers/route.ts` (stale_hours live) | 2 |
| `src/inngest/client.ts` | 3 |
| `src/app/api/inngest/route.ts` | 3 (updated in 5) |
| `src/services/engineers.ts` | 3 |
| `src/services/blockers.ts` | 3 |
| `src/services/dashboard.ts` | 3 |
| `src/inngest/dashboard-sync.ts` | 3 |
| `src/lib/ai.ts` | 4 |
| `src/types/schemas.ts` | 4 (updated in 5) |
| `src/repositories/chat.ts` | 4 |
| `src/app/api/chat/route.ts` | 4 |
| `src/repositories/reports.ts` | 5 |
| `src/services/summary.ts` | 5 |
| `src/inngest/generate-summary.ts` | 5 |
| `src/app/api/summary/route.ts` | 5 |

---

## Final Project Structure

### Annotated File Tree

```
src/
│
├── app/                              ← Next.js App Router (HTTP layer only)
│   ├── layout.tsx                    ✅ pre-built
│   ├── globals.css                   ✅ pre-built
│   ├── favicon.ico                   ✅ pre-built
│   │
│   ├── dashboard/                    ✅ pre-built (frontend)
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── settings/page.tsx
│   │   └── summary/page.tsx
│   │
│   └── api/                          ← API routes — thin handlers, no business logic
│       ├── inngest/
│       │   └── route.ts              🔧 Phase 3 (updated Phase 5) — Inngest webhook handler
│       ├── dashboard/
│       │   ├── metrics/route.ts      🔧 Phase 2 — uses repositories/metrics; updated Phase 3 to call enrichMetrics()
│       │   ├── blockers/route.ts     🔧 Phase 2 — uses repositories/blockers RPC for live stale_hours
│       │   └── activity/route.ts     🔧 Phase 2 — uses repositories/activity; updated Phase 3 to call enrichTeamActivity()
│       ├── chat/
│       │   └── route.ts              🔧 Phase 4 — streams Claude response, returns X-Session-ID
│       └── summary/
│           └── route.ts              🔧 Phase 5 — triggers Inngest event, returns report
│
├── inngest/                          ← Background job definitions (orchestrators only)
│   ├── client.ts                     🔧 Phase 3 — Inngest client singleton
│   ├── dashboard-sync.ts             🔧 Phase 3 — cron: gather → aggregate → write
│   └── generate-summary.ts          🔧 Phase 5 — event: fetch → generate → save
│
├── repositories/                     ← All Supabase reads and writes — one file per domain
│   ├── team.ts                       🔧 Phase 2 — getTeamConfig(), getEngineers()
│   ├── metrics.ts                    🔧 Phase 2 (read) / Phase 3 (write: updateDashboardMetrics)
│   ├── blockers.ts                   🔧 Phase 2 (read) / Phase 3 (write: replaceBlockedItems)
│   ├── activity.ts                   🔧 Phase 2 (read) / Phase 3 (write: upsertTeamActivity)
│   ├── chat.ts                       🔧 Phase 4 — createChatSession(), updateChatSession()
│   └── reports.ts                    🔧 Phase 5 — createWeeklyReport(), updateWeeklyReport(), getWeeklyReport(), getLatestWeeklyReport()
│
├── services/                         ← Pure business logic — NO I/O imports allowed
│   ├── engineers.ts                  🔧 Phase 3 — map raw Composio data to Engineer shape
│   ├── blockers.ts                   🔧 Phase 3 — detect blocked tickets from Linear data
│   ├── dashboard.ts                  🔧 Phase 3 — aggregate metrics from raw tool results
│   └── summary.ts                   🔧 Phase 5 — build WeeklyReport from aggregated data
│
├── lib/                              ← SDK clients and utilities (one concern per file)
│   ├── supabase.ts                   ✅ Phase 1 — Supabase service-role client
│   ├── config.ts                     🔧 Phase 2 — static constants only (APP_NAME); DB queries moved to repositories/
│   ├── composio.ts                   🔧 Phase 2 — executeTool(), getChatTools()
│   ├── ai.ts                         🔧 Phase 4 — claude model instance, MODEL_ID
│   ├── utils.ts                      ✅ pre-built
│   └── i18n/
│       ├── index.ts                  ✅ pre-built
│       └── eng.ts                    ✅ pre-built
│
├── types/                            ← Shared TypeScript types (no runtime code)
│   ├── database.ts                   ✅ Phase 1 — Supabase table row types
│   └── schemas.ts                    🔧 Phase 4 — Zod schemas (WeeklyReportSchema added Phase 5)
│
├── components/                       ✅ pre-built (frontend only)
│   ├── ui/                           — shadcn/ui primitives
│   ├── dashboard/                    — BlockersList, StatCard, TeamActivity, DeliveryPulse
│   ├── chat/                         — ChatPanel, ChatMessage, ChatBubble
│   ├── summary/                      — WeeklyReport, GenerateButton
│   ├── app-sidebar.tsx
│   ├── dashboard-header.tsx
│   └── theme-provider.tsx
│
└── hooks/                            ✅ pre-built (frontend only)
    ├── useChat.ts
    ├── useDashboard.ts
    └── use-mobile.ts
```

**Legend:** ✅ already exists and complete · 🔧 created or modified in this plan

---

### Layer Responsibilities

| Layer | Directory | Rule |
|-------|-----------|------|
| **HTTP** | `app/api/` | Receive request → call repository or Inngest → return response. No business logic. |
| **Background Jobs** | `inngest/` | Orchestrate multi-step flows. Call `lib/` for I/O, call `services/` for logic, call `repositories/` for DB writes. |
| **Business Logic** | `services/` | Pure functions. Input: raw data. Output: typed domain objects. Zero I/O. |
| **Data Access** | `repositories/` | All Supabase reads and writes. One file per domain (team, metrics, blockers, activity, chat, reports). Never imports from `services/`. |
| **SDK Clients** | `lib/` | One file per external system. Exports typed functions. Never imports from `services/` or `repositories/`. |
| **Types** | `types/` | Shared TypeScript interfaces and Zod schemas. Imported by all layers. |
| **Frontend** | `app/dashboard/`, `components/`, `hooks/` | React only. Never import from `inngest/` or `services/`. |

---

### Import Rules (what each layer may import)

```
app/api/route.ts
  → repositories/*  (all DB reads/writes)
  → lib/*           (SDK calls if needed)
  → services/*      (business logic if needed)
  → types/*         (request/response types)

inngest/*.ts
  → repositories/*  (DB reads and writes)
  → lib/*           (composio, ai, config)
  → services/*      (pure transform logic)
  → types/*

repositories/*.ts
  → lib/supabase    ONLY — no services, no composio, no ai
  → types/*

services/*.ts
  → types/*         ONLY — no lib, no repositories, no supabase
  (receives data as arguments, returns typed results)

lib/*.ts
  → types/*
  → other lib/*     (e.g., ai.ts imports composio.ts for agent tools)

types/*.ts
  → nothing         (leaf node — no imports from this project)
```

**Critical:** `services/` must never import from `lib/`, `inngest/`, or `app/`. If a service needs data from Supabase or Composio, the caller (Inngest function or API route) fetches it and passes it in as a parameter.

---

### Data Flow

```
Cron trigger (every 15 min)
  └─ inngest/dashboard-sync.ts
       ├─ Step 1 "gather"
       │    ├─ repositories/team.ts → getTeamConfig(), getEngineers()
       │    └─ lib/composio.ts     → executeTool()
       │         ├─ GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY  (per repo, parallel)
       │         ├─ LINEAR_LIST_LINEAR_STATES                   (parallel)
       │         ├─ LINEAR_LIST_LINEAR_ISSUES                   (parallel)
       │         └─ GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST      (per open PR, after above)
       └─ Step 2 "aggregate-and-write"
            ├─ services/dashboard.ts  → aggregatePRCounts, aggregateTicketCounts, computeTrend, buildTeamActivity
            ├─ services/blockers.ts   → detectStalePRs, detectBlockedTickets
            └─ lib/supabase.ts        → update metrics, rpc replace_blocked_items, upsert team_activity

HTTP POST /api/chat
  └─ app/api/chat/route.ts
       └─ lib/ai.ts
            ├─ lib/composio.ts     → getChatTools()  (30 tools exposed to Claude)
            └─ Vercel AI SDK       → streamText() with maxSteps: 10
                 ↑ Claude picks tools and calls executeTool() as needed

HTTP POST /api/summary
  └─ app/api/summary/route.ts
       └─ inngest.send("summary/generate")
            └─ inngest/generate-summary.ts
                 ├─ Step 1 "gather-data"
                 │    ├─ repositories/team.ts → getTeamConfig(), getEngineers()
                 │    └─ lib/composio.ts     → executeTool()
                 │         ├─ GITHUB_LIST_PULL_REQUESTS_IN_A_REPOSITORY       (per repo, parallel)
                 │         ├─ LINEAR_LIST_LINEAR_STATES                        (parallel)
                 │         ├─ LINEAR_LIST_LINEAR_ISSUES                        (parallel)
                 │         ├─ LINEAR_GET_CYCLES_BY_TEAM_ID                     (parallel)
                 │         ├─ SLACK_SEARCH_MESSAGES (count:20, channel_ids)     (parallel)
                 │         ├─ GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST           (per open PR, after batch 1)
                 │         └─ LINEAR_GET_LINEAR_ISSUE                          (per blocked issue, after batch 1)
                 │         NOTE: GITHUB_LIST_REVIEW_REQUESTS_FOR_A_PULL_REQUEST does not exist in Composio
                 │               Use GITHUB_GET_A_PULL_REQUEST.requested_reviewers[] instead
                 │               LINEAR_LIST_LINEAR_COMMENTS does not exist — use LINEAR_GET_LINEAR_ISSUE
                 ├─ Step 2 "synthesize-with-claude"
                 │    ├─ services/summary.ts → buildSummarySystemPrompt, formatGatheredData
                 │    └─ lib/ai.ts           → generateObject(WeeklyReportSchema)
                 └─ Step 3 "store-result"
                      └─ lib/supabase.ts     → update weekly_reports row
```
