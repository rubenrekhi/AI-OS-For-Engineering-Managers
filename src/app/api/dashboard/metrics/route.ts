import { NextResponse } from 'next/server';
import { getDashboardMetrics } from '@/repositories/metrics';

export async function GET() {
  try {
    const data = await getDashboardMetrics();

    const prsPercentageChange = data.prs_merged_last_week === 0
      ? null
      : Math.round(((data.prs_merged_this_week - data.prs_merged_last_week) / data.prs_merged_last_week) * 100);

    const ticketsPercentageChange = data.tickets_completed_last_week === 0
      ? null
      : Math.round(((data.tickets_completed_this_week - data.tickets_completed_last_week) / data.tickets_completed_last_week) * 100);

    return NextResponse.json({
      ...data,
      prs_percentage_change: prsPercentageChange,
      tickets_percentage_change: ticketsPercentageChange,
    });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
