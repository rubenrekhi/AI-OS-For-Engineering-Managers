import type { Engineer } from "@/types/database";
import type { RawPR, RawCommit, RawReview, RawPRComment, RawIssueComment, RawSlackMessage, RawIssue } from "@/types/services";

export function resolveEngineerByGithub(
  githubUsername: string,
  engineers: Engineer[],
): Engineer | null {
  return engineers.find((e) => e.github_username === githubUsername) ?? null;
}

export function resolveEngineerByLinear(
  linearUserId: string,
  engineers: Engineer[],
): Engineer | null {
  return engineers.find((e) => e.linear_user_id === linearUserId) ?? null;
}

export function resolveEngineerBySlack(
  slackUserId: string,
  engineers: Engineer[],
): Engineer | null {
  return engineers.find((e) => e.slack_user_id === slackUserId) ?? null;
}

// Score weights and caps per signal per day
const SCORE_WEIGHTS = {
  commits:          { cap: 5,  weight: 0.30 },
  prsMerged:        { cap: 2,  weight: 0.20 },
  reviews:          { cap: 3,  weight: 0.20 },
  prComments:       { cap: 5,  weight: 0.10 },
  ticketsCompleted: { cap: 2,  weight: 0.10 },
  slackMessages:    { cap: 10, weight: 0.10 },
};

// Computes a 0–1 activity score per engineer for a single UTC day window [dayStart, dayEnd].
export function computeEngineerDailyScores(
  dayStart: Date,
  dayEnd: Date,
  allPRs: RawPR[],
  commits: RawCommit[],
  reviews: RawReview[][],
  prComments: RawPRComment[][],
  issueComments: RawIssueComment[][],
  slackMessages: RawSlackMessage[],
  linearIssues: RawIssue[],
  engineers: Engineer[],
): Map<string, number> {
  const startMs = dayStart.getTime();
  const endMs = dayEnd.getTime();

  const counts = new Map<string, {
    commits: number;
    prsMerged: number;
    reviews: number;
    prComments: number;
    ticketsCompleted: number;
    slackMessages: number;
  }>();

  for (const eng of engineers) {
    counts.set(eng.id, { commits: 0, prsMerged: 0, reviews: 0, prComments: 0, ticketsCompleted: 0, slackMessages: 0 });
  }

  for (const pr of allPRs) {
    if (!pr.merged_at || !pr.user?.login) continue;
    const t = new Date(pr.merged_at).getTime();
    if (t < startMs || t > endMs) continue;
    const eng = resolveEngineerByGithub(pr.user.login, engineers);
    if (!eng) continue;
    counts.get(eng.id)!.prsMerged++;
  }

  for (const commit of commits) {
    if (!commit.author?.login || !commit.commit?.author?.date) continue;
    const t = new Date(commit.commit.author.date).getTime();
    if (t < startMs || t > endMs) continue;
    const eng = resolveEngineerByGithub(commit.author.login, engineers);
    if (!eng) continue;
    counts.get(eng.id)!.commits++;
  }

  for (const prReviews of reviews) {
    for (const review of prReviews) {
      if (!review.user?.login || !review.submitted_at) continue;
      const t = new Date(review.submitted_at).getTime();
      if (t < startMs || t > endMs) continue;
      const eng = resolveEngineerByGithub(review.user.login, engineers);
      if (!eng) continue;
      counts.get(eng.id)!.reviews++;
    }
  }

  for (const comments of [...prComments, ...issueComments]) {
    for (const comment of comments) {
      if (!comment.user?.login || !comment.created_at) continue;
      const t = new Date(comment.created_at).getTime();
      if (t < startMs || t > endMs) continue;
      const eng = resolveEngineerByGithub(comment.user.login, engineers);
      if (!eng) continue;
      counts.get(eng.id)!.prComments++;
    }
  }

  for (const issue of linearIssues) {
    if (!issue.assignee?.id || !issue.updatedAt) continue;
    if (!issue.state?.name || !/done|complet/i.test(issue.state.name)) continue;
    const t = new Date(issue.updatedAt).getTime();
    if (t < startMs || t > endMs) continue;
    const eng = resolveEngineerByLinear(issue.assignee.id, engineers);
    if (!eng) continue;
    counts.get(eng.id)!.ticketsCompleted++;
  }

  for (const msg of slackMessages) {
    if (!msg.user || !msg.ts) continue;
    const t = parseFloat(msg.ts) * 1000;
    if (t < startMs || t > endMs) continue;
    const eng = resolveEngineerBySlack(msg.user, engineers);
    if (!eng) continue;
    counts.get(eng.id)!.slackMessages++;
  }

  const scores = new Map<string, number>();
  for (const [engId, c] of counts) {
    const score =
      SCORE_WEIGHTS.commits.weight          * Math.min(c.commits          / SCORE_WEIGHTS.commits.cap,          1) +
      SCORE_WEIGHTS.prsMerged.weight        * Math.min(c.prsMerged        / SCORE_WEIGHTS.prsMerged.cap,        1) +
      SCORE_WEIGHTS.reviews.weight          * Math.min(c.reviews          / SCORE_WEIGHTS.reviews.cap,          1) +
      SCORE_WEIGHTS.prComments.weight       * Math.min(c.prComments       / SCORE_WEIGHTS.prComments.cap,       1) +
      SCORE_WEIGHTS.ticketsCompleted.weight * Math.min(c.ticketsCompleted / SCORE_WEIGHTS.ticketsCompleted.cap, 1) +
      SCORE_WEIGHTS.slackMessages.weight    * Math.min(c.slackMessages    / SCORE_WEIGHTS.slackMessages.cap,    1);
    scores.set(engId, Math.round(score * 100) / 100);
  }

  return scores;
}
