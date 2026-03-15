import { createAnthropic } from "@ai-sdk/anthropic";

export const MODEL_ID = "claude-sonnet-4-6";

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export const claude = anthropic(MODEL_ID);
