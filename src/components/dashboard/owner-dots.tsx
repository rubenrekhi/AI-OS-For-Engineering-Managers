"use client";

import { useState } from "react";

export interface OwnerDot {
  name: string;
  count: number;
}

interface OwnerDotsProps {
  owners: OwnerDot[];
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function OwnerDots({ owners }: OwnerDotsProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  if (owners.length === 0) return null;

  const hoveredOwner = hovered ? owners.find((o) => o.name === hovered) : null;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex -space-x-1.5">
        {owners.map((owner) => (
          <div
            key={owner.name}
            className={`flex size-7 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground ring-2 ring-card transition-opacity ${hovered && hovered !== owner.name ? "opacity-40" : ""}`}
            onMouseEnter={() => setHovered(owner.name)}
            onMouseLeave={() => setHovered(null)}
          >
            {getInitials(owner.name)}
          </div>
        ))}
      </div>
      <p className="h-3.5 text-[10px] text-muted-foreground">
        {hoveredOwner ? `${hoveredOwner.name} · ${hoveredOwner.count} stale` : "\u00A0"}
      </p>
    </div>
  );
}
