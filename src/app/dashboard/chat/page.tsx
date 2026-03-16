"use client";

import { useState } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { ChatView } from "@/components/chat/chat-view";
import { t } from "@/lib/i18n";

const i = t();

export default function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  return (
    <>
      <DashboardHeader title={i.brand.agentName} />
      <ChatView sessionId={sessionId} onSessionCreated={setSessionId} />
    </>
  );
}
