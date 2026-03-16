"use client";

import type { UIMessage } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2 } from "lucide-react";
import { ThinkingPanel } from "@/components/chat/thinking-panel";

interface ChatMessageProps {
  message: UIMessage;
  isStreaming?: boolean;
}

export function ChatMessage({ message, isStreaming }: ChatMessageProps) {
  if (message.role === "user") {
    return <UserMessage message={message} />;
  }
  return <AssistantMessage message={message} isStreaming={isStreaming} />;
}

function UserMessage({ message }: { message: UIMessage }) {
  const text = message.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("");

  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
        {text}
      </div>
    </div>
  );
}

function AssistantMessage({
  message,
  isStreaming,
}: {
  message: UIMessage;
  isStreaming?: boolean;
}) {
  const textParts = message.parts.filter((p) => p.type === "text");
  const text = textParts.map((p) => p.text).join("");
  const nonTextParts = message.parts.filter((p) => p.type !== "text");
  const hasStartedText = text.length > 0;

  return (
    <div className="flex justify-start">
      <div className="max-w-[80%] text-sm">
        {nonTextParts.length > 0 && (
          <ThinkingPanel parts={nonTextParts} isStreaming={isStreaming} />
        )}

        {isStreaming && !hasStartedText && (
          <Loader2 className="mt-1 size-4 animate-spin text-muted-foreground" />
        )}

        {hasStartedText && (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}
