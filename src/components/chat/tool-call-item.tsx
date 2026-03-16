"use client";

import { useState } from "react";
import type { UIMessage } from "ai";
import { ChevronRight, Check, Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type ToolPart = Extract<
  UIMessage["parts"][number],
  { type: `tool-${string}` } | { type: "dynamic-tool" }
>;

interface ToolCallItemProps {
  part: ToolPart;
}

/** Extract a human-readable name from the tool part type string. */
function getToolName(part: ToolPart): string {
  if (part.type === "dynamic-tool") {
    return formatToolSlug(part.toolName);
  }
  // Static tool parts have type "tool-TOOL_SLUG"
  return formatToolSlug(part.type.slice(5));
}

/** Turn "GITHUB_LIST_PULL_REQUESTS" into "List pull requests" */
function formatToolSlug(slug: string): string {
  // Strip platform prefix (GITHUB_, LINEAR_, SLACK_)
  const withoutPrefix = slug.replace(/^(GITHUB|LINEAR|SLACK)_/, "");
  return withoutPrefix
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function StatusIcon({ state }: { state: string }) {
  switch (state) {
    case "output-available":
      return <Check className="size-3.5 text-emerald-500" />;
    case "output-error":
      return <AlertCircle className="size-3.5 text-destructive" />;
    default:
      return <Loader2 className="size-3.5 animate-spin text-muted-foreground" />;
  }
}

export function ToolCallItem({ part }: ToolCallItemProps) {
  const [expanded, setExpanded] = useState(false);
  const name = getToolName(part);
  const hasOutput = part.state === "output-available" || part.state === "output-error";

  return (
    <div className="text-xs">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-muted-foreground hover:bg-muted/50"
      >
        <ChevronRight
          className={cn(
            "size-3 shrink-0 transition-transform",
            expanded && "rotate-90",
          )}
        />
        <StatusIcon state={part.state} />
        <span className="truncate">{name}</span>
      </button>

      {expanded && hasOutput && (
        <div className="ml-6 mt-1 max-h-48 overflow-auto rounded border bg-muted/30 p-2">
          <pre className="whitespace-pre-wrap break-all text-[11px] text-muted-foreground">
            {part.state === "output-error"
              ? part.errorText
              : JSON.stringify(part.output, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
