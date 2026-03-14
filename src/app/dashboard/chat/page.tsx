"use client";

import { useRef, useCallback } from "react";
import { ArrowUp, MessageSquare } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

export default function ChatPage() {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleInput = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  return (
    <>
      <DashboardHeader title={i.brand.agentName} />
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Messages area */}
        <div className="flex flex-1 items-center justify-center overflow-y-auto p-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <MessageSquare className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {i.chat.emptyState}
            </p>
          </div>
        </div>

        {/* Input */}
        <div className="border-t p-4">
          <div className="mx-auto flex max-w-2xl items-end gap-2 rounded-lg border bg-background p-2">
            <textarea
              ref={textareaRef}
              onInput={handleInput}
              placeholder={i.chat.inputPlaceholder}
              rows={1}
              className="max-h-40 flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <Button size="icon-xs" className="shrink-0 rounded-full">
              <ArrowUp className="size-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
