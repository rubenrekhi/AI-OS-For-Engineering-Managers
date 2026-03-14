// This route has been split into three separate endpoints per the architecture:
// GET /api/dashboard/metrics  → dashboard_metrics table (delivery pulse numbers)
// GET /api/dashboard/blockers → blocked_items table (blocked tickets + stale PRs)
// GET /api/dashboard/activity → team_activity table (per-engineer snapshot)
