"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

const POLL_INTERVAL_MS = 15_000;
const POLL_TIMEOUT_MS = 120_000;

export function GenerateButton({ className }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const reportIdRef = useRef<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  function stopPolling() {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    reportIdRef.current = null;
    setLoading(false);
  }

  function startPolling(reportId: string) {
    reportIdRef.current = reportId;
    timeoutRef.current = setTimeout(() => {
      stopPolling();
      router.refresh();
    }, POLL_TIMEOUT_MS);
    intervalRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/summary?id=${reportId}`);
        if (!res.ok) return;
        const report = await res.json();
        if (report.status !== "generating") {
          stopPolling();
          router.refresh();
        }
      } catch {
        // Network error — keep polling
      }
    }, POLL_INTERVAL_MS);
  }

  async function handleGenerate() {
    setLoading(true);
    try {
      const res = await fetch("/api/summary", { method: "POST" });
      const { reportId } = await res.json();
      router.refresh();
      startPolling(reportId);
    } catch {
      setLoading(false);
    }
  }

  return (
    <Button
      variant="default"
      size="sm"
      onClick={handleGenerate}
      disabled={loading}
      className={`cursor-pointer ${className ?? ""}`}
    >
      {loading ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Sparkles className="size-3.5" />
      )}
      {loading ? i.summary.generating : i.summary.generateNow}
    </Button>
  );
}
