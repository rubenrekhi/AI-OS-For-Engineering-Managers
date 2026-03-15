import { NextRequest, NextResponse } from 'next/server';
import { getTeamActivity } from '@/repositories/activity';
import { enrichTeamActivity } from '@/services/dashboard';

export async function GET(req: NextRequest) {
  const sortBy = req.nextUrl.searchParams.get('sort');
  const ascending = req.nextUrl.searchParams.get('order') === 'asc';

  try {
    const data = await getTeamActivity(sortBy, ascending);
    return NextResponse.json(enrichTeamActivity(data));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
