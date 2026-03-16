import { NextRequest, NextResponse } from "next/server";
import { inngest } from "@/inngest/client";
import { getReportingPeriod } from "@/services/summary";
import { createWeeklyReport, getWeeklyReport, getLatestWeeklyReport } from "@/repositories/reports";

export async function POST() {
  const period = getReportingPeriod();
  const reportId = await createWeeklyReport(period.start, period.end);
  await inngest.send({
    name: "summary/generate",
    data: { reportId, startedAt: Date.now() },
  });
  return NextResponse.json({ reportId });
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const report = await getWeeklyReport(id);
    return NextResponse.json(report);
  }
  const report = await getLatestWeeklyReport();
  return NextResponse.json(report);
}
