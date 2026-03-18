export interface RawCycle {
  startsAt?: string;
  endsAt?: string;
  issues?: { nodes?: { estimate?: number | null }[] };
}

export interface RawPR {
  state: string;
  merged_at: string | null;
  updated_at: string;
  user?: { login: string };
  requested_reviewers?: { login: string }[];
}

export interface RawIssue {
  assignee?: { id: string; name?: string; email?: string };
  state?: { name: string }; // only name is returned — no id or type
  updatedAt?: string;       // completedAt is not returned — updatedAt used as proxy
}

export interface RawReview {
  submitted_at: string;
  user?: { login: string };
}

export interface RawCommit {
  commit?: { author?: { date?: string } };
  author?: { login: string };
}

export interface RawSlackMessage {
  user?: string;
  ts: string;
}

export interface RawPRComment {
  created_at: string;
  user?: { login: string };
}

// General PR conversation comments (issue comments in GitHub's API)
export interface RawIssueComment {
  created_at: string;
  user?: { login: string };
}

export interface RawLinearState {
  id: string;
  type: string;
}

export interface RawLinearIssueForWork {
  id: string;
  identifier: string;
  title: string;
  url?: string;
  state?: { name: string };
  assignee?: { id: string };
}
