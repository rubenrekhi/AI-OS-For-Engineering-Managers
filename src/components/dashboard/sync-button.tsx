"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 60000;

export function SyncButton() {
  const [syncing, setSyncing] = useState(false);
  const router = useRouter();

  const pollUntilFresh = useCallback(
    async (triggeredAt: number): Promise<boolean> => {
      const deadline = Date.now() + POLL_TIMEOUT_MS;

      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
        try {
          const res = await fetch("/api/dashboard/metrics");
          if (res.ok) {
            const data = await res.json();
            if (data.synced_at && new Date(data.synced_at).getTime() > triggeredAt) {
              return true;
            }
          }
        } catch {
          // Network error — keep polling
        }
      }
      return false;
    },
    [],
  );

  const handleSync = async () => {
    setSyncing(true);
    const triggeredAt = Date.now();

    try {
      await fetch("/api/dashboard/sync", { method: "POST" });
      const fresh = await pollUntilFresh(triggeredAt);
      if (fresh) {
        router.refresh();
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Button variant="default" size="sm" onClick={handleSync} disabled={syncing} className="cursor-pointer">
      <RefreshCw className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
      {syncing ? i.dashboard.syncing : i.dashboard.syncNow}
    </Button>
  );
}
