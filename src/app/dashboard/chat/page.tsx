"use client";

import { useState, useCallback } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { ChatView } from "@/components/chat/chat-view";
import { t } from "@/lib/i18n";

const i = t();

export default function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  const handleSessionCreated = useCallback((id: string) => {
    setSessionId(id);
    // Update URL without navigating — keeps the current ChatView mounted
    window.history.replaceState(null, "", `/dashboard/chat/${id}`);
  }, []);

  return (
    <>
      <DashboardHeader title={i.brand.agentName} />
      <ChatView sessionId={sessionId} onSessionCreated={handleSessionCreated} />
    </>
  );
}
