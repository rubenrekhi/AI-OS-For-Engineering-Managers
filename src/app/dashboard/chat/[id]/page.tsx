"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { UIMessage } from "ai";
import { Plus } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { buttonVariants } from "@/components/ui/button";
import { ChatView } from "@/components/chat/chat-view";
import { t } from "@/lib/i18n";
import type { ChatMessage } from "@/types/database";

const i = t();

/** Extract text from stored content — may be a string or AI SDK content parts array. */
function extractText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter(
        (p: unknown): p is { type: "text"; text: string } =>
          typeof p === "object" &&
          p !== null &&
          "type" in p &&
          (p as { type: string }).type === "text" &&
          "text" in p,
      )
      .map((p) => p.text)
      .join("");
  }
  return "";
}

/** Convert stored messages from Supabase into UIMessage[] for useChat. */
function toUIMessages(stored: ChatMessage[]): UIMessage[] {
  return stored
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m, idx) => ({
      id: `stored-${idx}`,
      role: m.role as "user" | "assistant",
      parts: [{ type: "text" as const, text: extractText(m.content) }],
    }))
    .filter((m) => m.parts[0].text.length > 0);
}

export default function ChatSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [initialMessages, setInitialMessages] = useState<
    UIMessage[] | undefined
  >(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/chat/sessions/${id}`)
      .then((res) => {
        if (!res.ok) {
          router.replace("/dashboard/chat");
          return null;
        }
        return res.json();
      })
      .then((session) => {
        if (session) {
          setInitialMessages(toUIMessages(session.messages));
        }
      })
      .catch(() => {
        router.replace("/dashboard/chat");
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  if (loading) {
    return (
      <div className="absolute inset-0 flex flex-col">
        <DashboardHeader title={i.brand.agentName} />
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 flex flex-col">
      <DashboardHeader
        title={i.brand.agentName}
        actions={
          <Link href="/dashboard/chat" className={buttonVariants({ size: "sm" })}>
            <Plus className="size-4" />
            {i.chat.newChat}
          </Link>
        }
      />
      <ChatView sessionId={id} initialMessages={initialMessages} />
    </div>
  );
}
