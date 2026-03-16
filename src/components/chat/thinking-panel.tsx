"use client";

import { useState, useEffect } from "react";
import type { UIMessage } from "ai";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ToolCallItem } from "@/components/chat/tool-call-item";
import { t } from "@/lib/i18n";

const i = t();

type Part = UIMessage["parts"][number];

interface ThinkingPanelProps {
  parts: Part[];
  isStreaming?: boolean;
}

function isToolPart(
  part: Part,
): part is Extract<Part, { type: `tool-${string}` } | { type: "dynamic-tool" }> {
  return part.type.startsWith("tool-") || part.type === "dynamic-tool";
}

function isReasoningPart(
  part: Part,
): part is Extract<Part, { type: "reasoning" }> {
  return part.type === "reasoning";
}

export function ThinkingPanel({ parts, isStreaming }: ThinkingPanelProps) {
  const [manualToggle, setManualToggle] = useState<boolean | null>(null);

  const toolParts = parts.filter(isToolPart);
  const reasoningParts = parts.filter(isReasoningPart);

  // Auto-expand when streaming and tool calls arrive, unless user manually toggled
  const expanded = manualToggle ?? (isStreaming === true && toolParts.length > 0);

  // Reset manual toggle when streaming ends so next message starts fresh
  useEffect(() => {
    if (!isStreaming) setManualToggle(null);
  }, [isStreaming]);

  if (toolParts.length === 0 && reasoningParts.length === 0) return null;

  return (
    <div className="mb-2">
      <button
        onClick={() => setManualToggle(!expanded)}
        className="flex items-center gap-1.5 rounded px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted/50"
      >
        <ChevronRight
          className={cn(
            "size-3 shrink-0 transition-transform",
            expanded && "rotate-90",
          )}
        />
        <span>
          {i.chat.thinking}
          {toolParts.length > 0 && (
            <span className="ml-1 text-muted-foreground/60">
              ({toolParts.length} tool {toolParts.length === 1 ? "call" : "calls"})
            </span>
          )}
        </span>
      </button>

      {expanded && (
        <div className="ml-2 mt-1 space-y-0.5 border-l pl-2">
          {reasoningParts.map((part, idx) => (
            <div
              key={`reasoning-${idx}`}
              className="px-1.5 py-1 text-xs text-muted-foreground italic"
            >
              {part.text}
            </div>
          ))}
          {toolParts.map((part) => (
            <ToolCallItem key={part.toolCallId} part={part} />
          ))}
        </div>
      )}
    </div>
  );
}
