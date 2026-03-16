import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { dashboardSync } from "@/inngest/dashboard-sync";
import { generateSummary } from "@/inngest/generate-summary";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [dashboardSync, generateSummary],
});
