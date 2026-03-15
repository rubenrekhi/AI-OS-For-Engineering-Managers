import type { Engineer } from "@/types/database";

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
