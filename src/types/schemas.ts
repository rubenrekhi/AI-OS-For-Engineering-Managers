import { z } from "zod";

const AnyPartSchema = z.object({ type: z.string() }).passthrough();

export const ChatMessageSchema = z.object({
  id: z.string().optional(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(AnyPartSchema),
});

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

export type RequestMessage = z.infer<typeof ChatMessageSchema>;
