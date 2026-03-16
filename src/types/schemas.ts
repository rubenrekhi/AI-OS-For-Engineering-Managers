import { z } from "zod";

const AnyPartSchema = z.object({ type: z.string() }).passthrough();

export const ChatMessageSchema = z.object({
  id: z.string().optional(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(AnyPartSchema),
});

export type RequestMessage = z.infer<typeof ChatMessageSchema>;
