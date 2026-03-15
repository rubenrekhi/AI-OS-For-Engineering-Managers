import { DashboardHeader } from "@/components/dashboard-header";
import { WeeklyReport } from "@/components/summary/weekly-report";
import { ReportSidebar } from "@/components/summary/report-sidebar";
import { t } from "@/lib/i18n";

const i = t();

export default function SummaryPage() {
  return (
    <>
      <DashboardHeader title={i.summary.title} />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
          <WeeklyReport />
          <div className="sticky top-6">
            <ReportSidebar />
          </div>
        </div>
      </div>
    </>
  );
}
