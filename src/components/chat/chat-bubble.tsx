"use client";

import { useState } from "react";
import { MessageSquare, X, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

export function ChatBubble() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {open && (
        <div className="mb-3 flex w-96 flex-col rounded-xl border bg-card shadow-lg">
          {/* Header */}
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="size-4" />
              <span className="text-sm font-semibold">{i.brand.agentName}</span>
            </div>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => setOpen(false)}
            >
              <X className="size-3.5" />
            </Button>
          </div>

          {/* Messages area */}
          <div className="h-80 overflow-y-auto p-4">
            <p className="text-sm text-muted-foreground">
              {i.chat.emptyState}
            </p>
          </div>

          {/* Input */}
          <div className="border-t p-3">
            <div className="flex items-end gap-2 rounded-lg border bg-background p-2">
              <textarea
                placeholder={i.chat.inputPlaceholder}
                rows={1}
                className="flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <Button size="icon-xs" className="shrink-0 rounded-full">
                <ArrowUp className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
        >
          <MessageSquare className="size-5" />
        </button>
      )}
    </div>
  );
}
