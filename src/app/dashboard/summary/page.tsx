import { DashboardHeader } from "@/components/dashboard-header";
import { ReportList } from "@/components/summary/report-list";
import { getAllWeeklyReports } from "@/repositories/reports";
import { t } from "@/lib/i18n";
import type { WeeklyReport } from "@/types/database";

const i = t();

export default async function SummaryPage() {
  let reports: WeeklyReport[] = [];

  try {
    reports = await getAllWeeklyReports();
  } catch {
    // Renders empty state
  }

  const lastCompleted = reports.find((r) => r.status === "completed");
  const lastGeneratedAt = lastCompleted?.created_at ?? null;

  return (
    <>
      <DashboardHeader title={i.summary.title} />
      <div className="flex-1 overflow-y-auto p-6">
        <ReportList reports={reports} lastGeneratedAt={lastGeneratedAt} />
      </div>
    </>
  );
}
