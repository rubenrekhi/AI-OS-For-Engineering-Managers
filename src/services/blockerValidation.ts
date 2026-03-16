import { generateObject } from "ai";
import { z } from "zod";
import { claude } from "@/lib/ai";
import type { BlockedItem } from "@/types/database";

type BlockedRow = Omit<BlockedItem, "id" | "synced_at">;

// Marks how a blocker was detected so validation and deduplication can treat
// explicit signals (state, label) differently from free-text signals (description, slack).
export type BlockedRowWithMeta = BlockedRow & {
  _detectionMethod: "state" | "label" | "description" | "slack" | "stale_pr";
};

const ValidationSchema = z.object({
  results: z.array(
    z.object({
      source_id: z.string(),
      is_blocker: z.boolean(),
    }),
  ),
});

// Validates free-text blocker candidates with Claude to filter out false positives.
// Explicit signals (state, label, stale PR) are trusted and pass through unvalidated.
// Single batched Claude call regardless of candidate count — keeps latency low.
export async function validateBlockersWithAI(
  candidates: BlockedRowWithMeta[],
): Promise<BlockedRow[]> {
  // Explicit signals — the user deliberately set this state/label, trust it
  const trusted = candidates.filter(
    (c) => c._detectionMethod === "state" || c._detectionMethod === "label" || c._detectionMethod === "stale_pr",
  );

  // Free-text signals — descriptions and Slack messages can have false positives
  const needsValidation = candidates.filter(
    (c) => c._detectionMethod === "description" || c._detectionMethod === "slack",
  );

  if (needsValidation.length === 0) return trusted.map(stripMeta);

  const candidateList = needsValidation
    .map((c, i) => `${i + 1}. [${c.source_id}] (${c.source}) "${c.title}"`)
    .join("\n");

  const { object } = await generateObject({
    model: claude,
    schema: ValidationSchema,
    prompt: `You are reviewing a list of potential blockers for an engineering team.
For each item, decide if it represents an ACTIVE blocker that is currently preventing progress.

Rules:
- Return true if the item clearly describes something actively blocked right now
- Return false if it's resolved ("unblocked", "fixed", "no longer blocked"), hypothetical, historical, or ambiguous
- Return false if "blocked" is used in a non-work-blocking sense (e.g. "blocked out time", "writer's block")

Candidates:
${candidateList}

Return a result for every source_id listed above.`,
  });

  const validatedIds = new Set(
    object.results.filter((r) => r.is_blocker).map((r) => r.source_id),
  );

  const validated = needsValidation.filter((c) => validatedIds.has(c.source_id));

  return [...trusted, ...validated].map(stripMeta);
}

// Deduplicates blocked items where a Slack message references a Linear ticket or GitHub PR
// that's already in the list. Rather than discarding the Slack entry, its text is attached
// as slack_context on the matched entry — preserving any additional insight from the thread.
//
// Matches on:
//   - Linear ticket identifiers in Slack text (e.g. "SEV-16", "ENG-42")
//   - GitHub PR numbers in Slack text (e.g. "#9", "PR #9", "PR #123")
//
// If multiple Slack messages match the same entry, contexts are joined with " | ".
export function deduplicateBlockers(blockers: BlockedRow[]): BlockedRow[] {
  const structured = blockers.filter(
    (b) => b.source === "linear" || b.source === "github",
  );
  const slackEntries = blockers.filter((b) => b.source === "slack");
  const standaloneSlack: BlockedRow[] = [];

  // Build a map of identifier → structured blocker index for fast lookup
  const identifierToIndex = new Map<string, number>();
  structured.forEach((b, i) => {
    if (b.identifier) identifierToIndex.set(b.identifier.toUpperCase(), i);
  });

  // Make a mutable copy so we can attach slack_context
  const enriched: BlockedRow[] = structured.map((b) => ({ ...b }));

  for (const slack of slackEntries) {
    const textUpper = slack.title.toUpperCase();
    let matched = false;

    for (const [id, idx] of identifierToIndex) {
      if (textUpper.includes(id)) {
        // Attach Slack context to the matched structured entry
        const existing = enriched[idx].slack_context;
        enriched[idx] = {
          ...enriched[idx],
          slack_context: existing
            ? `${existing} | ${slack.title}`
            : slack.title,
        };
        matched = true;
        break;
      }
    }

    // No matching structured entry — keep the Slack entry as its own blocker
    if (!matched) standaloneSlack.push(slack);
  }

  return [...enriched, ...standaloneSlack];
}

// Second deduplication pass using Claude for semantic matching.
// Handles cases where a Slack message describes the same blocker as a Linear/GitHub entry
// without explicitly mentioning its identifier (e.g. "the chat UI issue is still blocked"
// matching SEV-16 "Wire up Sevvy chat UI with backend").
//
// Only runs if there are unmatched Slack entries AND structured entries to compare against.
// Single batched Claude call — one match decision per standalone Slack entry.
export async function semanticDeduplicateBlockers(
  blockers: BlockedRow[],
): Promise<BlockedRow[]> {
  const structured = blockers.filter(
    (b) => b.source === "linear" || b.source === "github",
  );
  const standaloneSlack = blockers.filter((b) => b.source === "slack");

  // Nothing to match
  if (standaloneSlack.length === 0 || structured.length === 0) return blockers;

  const structuredList = structured
    .map((b, i) => `${i + 1}. [${b.source_id}] ${b.identifier ?? b.source}: "${b.title}"`)
    .join("\n");

  const slackList = standaloneSlack
    .map((s, i) => `${String.fromCharCode(65 + i)}. [${s.source_id}] "${s.title}"`)
    .join("\n");

  const SemanticMatchSchema = z.object({
    matches: z.array(
      z.object({
        slack_source_id: z.string(),
        matched_structured_source_id: z.string().nullable(),
      }),
    ),
  });

  const { object } = await generateObject({
    model: claude,
    schema: SemanticMatchSchema,
    prompt: `You are deduplicating blocked items for an engineering team.

Structured blockers (from Linear/GitHub):
${structuredList}

Slack messages that didn't match any structured blocker by identifier:
${slackList}

For each Slack message, determine if it is clearly describing the same blocker as one of the structured entries above — even if it doesn't mention the ticket ID or PR number explicitly.

Return the source_id of the matching structured entry, or null if it doesn't clearly match any.
Only match when you are confident — prefer null over a weak match.`,
  });

  // Build mutable copy of structured entries
  const enriched: BlockedRow[] = structured.map((b) => ({ ...b }));
  const sourceIdToIndex = new Map(structured.map((b, i) => [b.source_id, i]));
  const mergedSlackIds = new Set<string>();

  for (const match of object.matches) {
    if (!match.matched_structured_source_id) continue;
    const idx = sourceIdToIndex.get(match.matched_structured_source_id);
    if (idx === undefined) continue;

    const slackEntry = standaloneSlack.find(
      (s) => s.source_id === match.slack_source_id,
    );
    if (!slackEntry) continue;

    const existing = enriched[idx].slack_context;
    enriched[idx] = {
      ...enriched[idx],
      slack_context: existing
        ? `${existing} | ${slackEntry.title}`
        : slackEntry.title,
    };
    mergedSlackIds.add(match.slack_source_id);
  }

  // Keep Slack entries that weren't semantically matched
  const remainingSlack = standaloneSlack.filter(
    (s) => !mergedSlackIds.has(s.source_id),
  );

  return [...enriched, ...remainingSlack];
}

// Generates a concise factual description for each blocked item using a single batched
// Claude call. Synthesizes title, slack_context, blocked_reason, and staleness into
// a plain-English sentence an Engineering Manager can read at a glance.
//
// rawDescriptions: Map<source_id, raw text> — caller passes Linear issue descriptions
// and PR bodies so Claude has richer context where available.
export async function summarizeBlockers(
  blockers: BlockedRow[],
  rawDescriptions: Map<string, string> = new Map(),
): Promise<BlockedRow[]> {
  if (blockers.length === 0) return blockers;

  const now = Date.now();

  const SummarizationSchema = z.object({
    summaries: z.array(
      z.object({
        source_id: z.string(),
        ai_title: z.string(),
        description: z.string(),
      }),
    ),
  });

  const itemList = blockers
    .map((b) => {
      const staleDays = b.last_activity_at
        ? Math.floor((now - new Date(b.last_activity_at).getTime()) / (1000 * 60 * 60 * 24))
        : null;
      const rawDesc = rawDescriptions.get(b.source_id);

      const lines = [
        `source_id: ${b.source_id}`,
        `identifier: ${b.identifier ?? b.source}`,
        `title: "${b.title}"`,
        `blocked_reason: ${b.blocked_reason ?? "unknown"}`,
        staleDays !== null ? `stale: ${staleDays} day${staleDays === 1 ? "" : "s"}` : null,
        b.slack_context ? `slack_context: "${b.slack_context}"` : null,
        rawDesc ? `source_description: "${rawDesc.slice(0, 400)}"` : null,
      ]
        .filter(Boolean)
        .join("\n  ");

      return `- ${lines}`;
    })
    .join("\n\n");

  const { object } = await generateObject({
    model: claude,
    schema: SummarizationSchema,
    prompt: `You are summarizing blocked engineering work for an Engineering Manager.

For each blocked item below, generate:
1. ai_title: a short title (max 60 characters) that replaces the raw title — clear, specific, human-readable. Use the identifier (e.g. SEV-16 or #9) as a prefix. Example: "SEV-16: Chat UI backend wiring blocked"
2. description: a single factual sentence (max 160 characters) stating why it's blocked or how long it's been without activity. Incorporates any relevant Slack context if present. Uses plain English — no jargon, no invented details, no markdown.

Items:
${itemList}

Return an ai_title and description for every source_id listed.`,
  });

  const summaryMap = new Map(object.summaries.map((s) => [s.source_id, s]));

  return blockers.map((b) => ({
    ...b,
    ai_title: summaryMap.get(b.source_id)?.ai_title ?? null,
    description: summaryMap.get(b.source_id)?.description ?? null,
  }));
}

function stripMeta(c: BlockedRowWithMeta): BlockedRow {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _detectionMethod, ...row } = c;
  return row;
}
