import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

const SORTABLE_COLUMNS = ['display_name', 'open_tickets', 'open_prs', 'last_activity_at'] as const;
type SortColumn = (typeof SORTABLE_COLUMNS)[number];

const ACTIVE_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

export async function GET(req: NextRequest) {
  const sortBy = req.nextUrl.searchParams.get('sort') as SortColumn | null;
  const orderParam = req.nextUrl.searchParams.get('order');
  const ascending = orderParam === 'asc';

  const column = SORTABLE_COLUMNS.includes(sortBy as SortColumn) ? sortBy! : 'last_activity_at';

  const { data, error } = await supabase
    .from('team_activity')
    .select('*')
    .order(column, { ascending, nullsFirst: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const now = Date.now();
  const withStatus = data.map((row) => ({
    ...row,
    status:
      row.last_activity_at && now - new Date(row.last_activity_at).getTime() <= ACTIVE_THRESHOLD_MS
        ? 'active'
        : 'idle',
  }));

  return NextResponse.json(withStatus);
}
