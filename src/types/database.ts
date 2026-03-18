// TypeScript types matching Supabase tables

export interface TeamConfig {
  id: string;
  linear_team_id: string;
  linear_team_name: string | null;
  github_org: string;
  github_repos: string[];
  slack_channel_ids: string[];
  stale_pr_hours: number;
  composio_connection_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Engineer {
  id: string;
  display_name: string;
  github_username: string | null;
  linear_user_id: string | null;
  linear_display_name: string | null;
  slack_user_id: string | null;
  slack_display_name: string | null;
  email: string | null;
  is_active: boolean;
  created_at: string;
}

export interface DashboardMetrics {
  id: string;
  prs_merged_this_week: number;
  prs_merged_last_week: number;
  pr_trend: 'up' | 'down' | 'flat';
  tickets_completed_this_week: number;
  tickets_completed_last_week: number;
  ticket_trend: 'up' | 'down' | 'flat';
  blocked_count: number;
  upcoming_tickets_count: number;
  upcoming_story_points: number;
  synced_at: string;
}

export interface BlockedItem {
  id: string;
  source: 'linear' | 'github' | 'slack';
  source_id: string;
  title: string;
  identifier: string | null;
  owner_name: string | null;
  engineer_id: string | null;
  source_url: string;
  blocked_reason: 'blocked_status' | 'stale_review' | 'low_activity' | null;
  last_activity_at: string | null;
  slack_context: string | null;
  ai_title: string | null;
  description: string | null;
  first_detected_at: string;
  synced_at: string;
}

export interface TeamActivity {
  id: string;
  engineer_id: string;
  display_name: string;
  open_tickets: number;
  open_prs: number;
  pending_reviews: number;
  last_activity_at: string | null;
  last_activity_source: 'linear' | 'github' | 'slack' | null;
  synced_at: string;
}

export interface WeeklyReport {
  id: string;
  report_data: WeeklyReportData;
  reporting_period_start: string;
  reporting_period_end: string;
  model_used: string | null;
  generation_time_ms: number | null;
  status: 'generating' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
}

export interface WeeklyReportData {
  whatShipped: ShippedItem[];
  whatsBlocked: BlockedSummaryItem[];
  keyRisks: Risk[];
  nextPriorities: Priority[];
}

export interface ShippedItem {
  title: string;
  owner: string;
  sourceUrl: string;
  type: 'pr' | 'ticket';
}

export interface BlockedSummaryItem {
  title: string;
  owner: string;
  reason: string;
  sourceUrl: string;
  staleHours?: number;
}

export interface Risk {
  description: string;
  evidence: string;
  severity: 'high' | 'medium' | 'low';
}

export interface Priority {
  title: string;
  rationale: string;
  sourceUrl?: string;
}

export interface UserPreferences {
  id: number;
  theme_mode: 'light' | 'dark' | 'system';
  accent_color: string;
  updated_at: string;
}

export interface ActiveWorkItem {
  id: string;
  engineer_id: string;
  source: 'linear';
  source_id: string;
  identifier: string;
  title: string;
  status_slug: string;
  source_url: string | null;
  synced_at: string;
}

export interface ChatSession {
  id: string;
  title: string | null;
  messages: ChatMessage[];
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface ChatSessionSummary {
  id: string;
  title: string | null;
  updated_at: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: object[];
  sources?: string[];
}

export interface EngineerDailyActivity {
  id: string;
  engineer_id: string;
  date: string;       // "YYYY-MM-DD" UTC
  score: number;      // 0.0–1.0
  synced_at: string;
}
