import { NextRequest, NextResponse } from 'next/server';
import { getTeamActivity } from '@/repositories/activity';

const ACTIVE_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

export async function GET(req: NextRequest) {
  const sortBy = req.nextUrl.searchParams.get('sort');
  const ascending = req.nextUrl.searchParams.get('order') === 'asc';

  try {
    const data = await getTeamActivity(sortBy, ascending);

    const now = Date.now();
    const withStatus = data.map((row) => ({
      ...row,
      status:
        row.last_activity_at && now - new Date(row.last_activity_at).getTime() <= ACTIVE_THRESHOLD_MS
          ? 'active'
          : 'idle',
    }));

    return NextResponse.json(withStatus);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
