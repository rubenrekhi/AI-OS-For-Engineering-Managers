"use client";

import { useState } from "react";

export interface BlockerSeverityCounts {
  high: number;
  medium: number;
  low: number;
}

interface BlockerSeverityBarProps {
  counts: BlockerSeverityCounts;
}

const segments = [
  { key: "high" as const, color: "bg-red-500", label: "Critical (72h+ stale)" },
  { key: "medium" as const, color: "bg-orange-400", label: "Warning (24h+ stale)" },
  { key: "low" as const, color: "bg-muted-foreground", label: "Low (< 24h stale)" },
];

export function BlockerSeverityBar({ counts }: BlockerSeverityBarProps) {
  const [hovered, setHovered] = useState<keyof BlockerSeverityCounts | null>(null);
  const total = counts.high + counts.medium + counts.low;

  if (total === 0) return null;

  const hoveredSegment = hovered ? segments.find((s) => s.key === hovered) : null;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex h-8 w-24 overflow-hidden rounded-sm">
        {segments.map((seg) => {
          const count = counts[seg.key];
          if (count === 0) return null;
          const pct = (count / total) * 100;
          return (
            <div
              key={seg.key}
              className={`${seg.color} transition-opacity ${hovered && hovered !== seg.key ? "opacity-40" : ""}`}
              style={{ width: `${pct}%` }}
              onMouseEnter={() => setHovered(seg.key)}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
      </div>
      <p className="h-3.5 text-[10px] text-muted-foreground">
        {hoveredSegment ? `${counts[hoveredSegment.key]} ${hoveredSegment.label}` : "\u00A0"}
      </p>
    </div>
  );
}
