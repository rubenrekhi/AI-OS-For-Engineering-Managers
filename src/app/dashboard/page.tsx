import { DashboardHeader } from "@/components/dashboard-header";
import { t } from "@/lib/i18n";

const i = t();

export default function DashboardPage() {
  return (
    <div className="flex flex-1 flex-col">
      <DashboardHeader title={i.nav.dashboard} />
    </div>
  );
}
