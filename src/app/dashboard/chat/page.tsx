"use client";

import { Suspense, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { buttonVariants } from "@/components/ui/button";
import { ChatView } from "@/components/chat/chat-view";
import { t } from "@/lib/i18n";

const i = t();

function NewChatButton() {
  return (
    <Link href="/dashboard/chat" className={buttonVariants({ size: "sm" })}>
      <Plus className="size-4" />
      {i.chat.newChat}
    </Link>
  );
}

function ChatPageContent() {
  const searchParams = useSearchParams();
  const prefill = searchParams.get("prefill") ?? undefined;
  const [sessionId, setSessionId] = useState<string | null>(null);

  const handleSessionCreated = useCallback((id: string) => {
    setSessionId(id);
    window.history.replaceState(null, "", `/dashboard/chat/${id}`);
    window.dispatchEvent(new CustomEvent("chat-session-created"));
  }, []);

  return (
    <div className="absolute inset-0 flex flex-col">
      <DashboardHeader
        title={i.brand.agentName}
        actions={sessionId ? <NewChatButton /> : undefined}
      />
      <ChatView sessionId={sessionId} initialInput={prefill} onSessionCreated={handleSessionCreated} />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense>
      <ChatPageContent />
    </Suspense>
  );
}
