"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import type { UIMessage } from "ai";
import { ArrowUp, MessageSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatMessage } from "@/components/chat/chat-message";
import { t } from "@/lib/i18n";

const i = t();

interface ChatViewProps {
  sessionId: string | null;
  initialMessages?: UIMessage[];
  initialInput?: string;
  onSessionCreated?: (id: string) => void;
}

let currentSessionId: string | null = null;
let sessionCreatedCallback: ((id: string) => void) | undefined;

const transport = new DefaultChatTransport({
  api: "/api/chat",
  body: () => ({ sessionId: currentSessionId }),
  fetch: async (input, init) => {
    const response = await globalThis.fetch(input, init);
    const newId = response.headers.get("X-Session-ID");
    if (newId && !currentSessionId) {
      currentSessionId = newId;
      sessionCreatedCallback?.(newId);
    }
    return response;
  },
});

export function ChatView({
  sessionId,
  initialMessages,
  initialInput: initialInputProp,
  onSessionCreated,
}: ChatViewProps) {
  useEffect(() => {
    currentSessionId = sessionId;
    sessionCreatedCallback = onSessionCreated;
  });

  const [input, setInput] = useState(initialInputProp ?? "");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, stop, error } = useChat({
    transport,
    messages: initialMessages,
  });

  const isStreaming = status === "streaming" || status === "submitted";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const el = textareaRef.current;
    if (el && initialInputProp) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [initialInputProp]);

  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInput(e.target.value);
      const el = e.target;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    },
    [],
  );

  const handleSubmit = useCallback(() => {
    const text = input.trim();
    if (!text || isStreaming) return;

    sendMessage({ text });
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [input, sendMessage, isStreaming]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit],
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-1 flex-col overflow-y-auto p-6">
        {messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-center">
              <MessageSquare className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {i.chat.emptyState}
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
            {messages.map((message, idx) => (
              <ChatMessage
                key={message.id}
                message={message}
                isStreaming={
                  isStreaming &&
                  idx === messages.length - 1 &&
                  message.role === "assistant"
                }
              />
            ))}
            {error && (
              <div className="text-sm text-destructive">
                {i.chat.errorGeneric}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <div className="border-t p-4">
        <div className="mx-auto flex max-w-2xl items-end gap-2 rounded-lg border bg-background p-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={i.chat.inputPlaceholder}
            rows={1}
            className="max-h-40 flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {isStreaming ? (
            <Button
              size="icon-xs"
              variant="outline"
              className="shrink-0 rounded-full"
              onClick={stop}
            >
              <Square className="size-3" />
            </Button>
          ) : (
            <Button
              size="icon-xs"
              className="shrink-0 rounded-full"
              onClick={handleSubmit}
            >
              <ArrowUp className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
