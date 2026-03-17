import { NextRequest, NextResponse } from 'next/server';
import { getDailyActivityForWeek } from '@/repositories/engineerDailyActivity';
import { getWeekBounds, toUTCDateString } from '@/utils/dates';

export async function GET(req: NextRequest) {
  const weekParam = req.nextUrl.searchParams.get('week');

  // Derive Monday for the requested week (defaults to current week)
  const anchor = weekParam ? new Date(`${weekParam}T00:00:00.000Z`) : new Date();
  const monday = toUTCDateString(getWeekBounds(anchor).start);

  try {
    const data = await getDailyActivityForWeek(monday);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
