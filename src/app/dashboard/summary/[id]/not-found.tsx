import Link from "next/link";
import { FileX } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";

const i = t();

export default function ReportNotFound() {
  return (
    <>
      <DashboardHeader title={i.summary.title} />
      <div className="flex flex-1 items-center justify-center p-6">
        <Card className="flex max-w-sm flex-col items-center px-8 py-12 text-center">
          <FileX className="size-10 text-muted-foreground/40" />
          <p className="mt-3 text-sm font-medium">{i.summary.reportNotFound}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {i.summary.reportNotFoundDescription}
          </p>
          <Link
            href="/dashboard/summary"
            className={`mt-5 ${buttonVariants({ variant: "outline", size: "sm" })}`}
          >
            {i.summary.backToReports}
          </Link>
        </Card>
      </div>
    </>
  );
}
