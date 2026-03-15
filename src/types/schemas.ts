import { z } from "zod";

const TextPartSchema = z.object({
  type: z.literal("text"),
  text: z.string(),
});

export const ChatMessageSchema = z.object({
  id: z.string().optional(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(TextPartSchema.passthrough()),
});

export type RequestMessage = z.infer<typeof ChatMessageSchema>;
