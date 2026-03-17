-- ============================================
-- Sevino PoC — Seed Data
-- Run in Supabase SQL Editor
-- ============================================

-- 1. Team config
INSERT INTO team_config (
  linear_team_id,
  linear_team_name,
  github_org,
  github_repos,
  slack_channel_ids,
  stale_pr_hours,
  composio_connection_id
) VALUES (
  'team_placeholder_linear_id',
  'Engineering',
  'sevino-ai',
  ARRAY['sevino-poc', 'sevino-api'],
  ARRAY['C04ENG001'],
  48,
  null
);

-- 2. Engineers
INSERT INTO engineers (display_name, github_username, linear_user_id, linear_display_name, slack_user_id, slack_display_name, email, is_active) VALUES
  ('Marcus Rivera',  'marcusrivera',  'linear_user_001', 'Marcus Rivera',  'U04MR001', 'marcus.rivera',  'marcus@sevino.ai',  true),
  ('Priya Kapoor',   'priyakapoor',   'linear_user_002', 'Priya Kapoor',   'U04PK002', 'priya.kapoor',   'priya@sevino.ai',   true),
  ('Jake Thompson',  'jakethompson',  'linear_user_003', 'Jake Thompson',  'U04JT003', 'jake.thompson',  'jake@sevino.ai',    true),
  ('Dana Lee',       'danalee',       'linear_user_004', 'Dana Lee',       'U04DL004', 'dana.lee',       'dana@sevino.ai',    true),
  ('Chris Walsh',    'chriswalsh',    'linear_user_005', 'Chris Walsh',    'U04CW005', 'chris.walsh',    'chris@sevino.ai',   true);

-- 3. Dashboard metrics (update the existing seed row)
UPDATE dashboard_metrics SET
  prs_merged_this_week        = 8,
  prs_merged_last_week        = 5,
  pr_trend                    = 'up',
  tickets_completed_this_week = 12,
  tickets_completed_last_week = 14,
  ticket_trend                = 'down',
  blocked_count               = 3,
  synced_at                   = now();

-- 4. Blocked items
INSERT INTO blocked_items (source, source_id, title, identifier, owner_name, source_url, blocked_reason, last_activity_at, stale_hours) VALUES
  ('linear', 'lin_issue_001', 'Auth service throwing 401 on token refresh',  'ENG-42', 'Marcus Rivera', 'https://linear.app/sevino/issue/ENG-42', 'blocked_status', now() - interval '72 hours',  72),
  ('github', 'pr_338',        'feat: migrate user sessions to Redis',         'PR #338', 'Priya Kapoor',  'https://github.com/sevino-ai/sevino-api/pull/338', 'stale_review', now() - interval '51 hours', 51),
  ('linear', 'lin_issue_002', 'Webhook handler not retrying on 5xx response', 'ENG-57', 'Jake Thompson', 'https://linear.app/sevino/issue/ENG-57', 'blocked_status', now() - interval '36 hours',  36);

-- 5. Team activity
INSERT INTO team_activity (engineer_id, display_name, open_tickets, open_prs, last_activity_at, last_activity_source)
SELECT e.id, e.display_name, v.open_tickets, v.open_prs, v.last_activity_at, v.last_activity_source
FROM (
  VALUES
    ('Marcus Rivera',  3, 2, now() - interval '12 minutes', 'github'),
    ('Priya Kapoor',   5, 1, now() - interval '47 minutes', 'linear'),
    ('Jake Thompson',  2, 0, now() - interval '3 hours',    'linear'),
    ('Dana Lee',       4, 3, now() - interval '28 minutes', 'github'),
    ('Chris Walsh',    1, 1, now() - interval '1 hour',     'slack')
) AS v(display_name, open_tickets, open_prs, last_activity_at, last_activity_source)
JOIN engineers e ON e.display_name = v.display_name;
