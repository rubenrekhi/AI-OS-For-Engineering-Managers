import { DashboardHeader } from "@/components/dashboard-header";
import { t } from "@/lib/i18n";

const i = t();

export default function SummaryPage() {
  return (
    <>
      <DashboardHeader title={i.summary.title} />
      <div className="flex-1 p-6">
      </div>
    </>
  );
}
