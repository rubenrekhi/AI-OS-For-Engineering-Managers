import { notFound } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard-header";
import { WeeklyReport } from "@/components/summary/weekly-report";
import { getWeeklyReport } from "@/repositories/reports";
import { t } from "@/lib/i18n";

const i = t();

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let report;
  try {
    report = await getWeeklyReport(id);
  } catch {
    notFound();
  }

  if (report.status !== "completed") {
    notFound();
  }

  return (
    <>
      <DashboardHeader title={i.summary.title} />
      <div className="flex-1 overflow-y-auto p-6">
        <WeeklyReport report={report} />
      </div>
    </>
  );
}
