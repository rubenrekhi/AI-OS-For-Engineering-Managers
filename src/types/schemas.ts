import { z } from "zod";

export const ChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

// Named RequestMessage (not ChatMessage) to avoid collision with the ChatMessage
// interface in src/types/database.ts, which has a wider shape (toolCalls, sources).
// RequestMessage = what the client sends in. ChatMessage (database.ts) = what gets stored.
export type RequestMessage = z.infer<typeof ChatMessageSchema>;
