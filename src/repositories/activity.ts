import { supabase } from '@/lib/supabase';
import type { TeamActivity } from '@/types/database';

export async function upsertTeamActivity(
  rows: Omit<TeamActivity, 'id' | 'synced_at'>[],
): Promise<void> {
  for (const row of rows) {
    const { error } = await supabase
      .from('team_activity')
      .upsert({ ...row, synced_at: new Date().toISOString() }, { onConflict: 'engineer_id' });
    if (error) throw new Error(`Failed to upsert team activity: ${error.message}`);
  }
}

const SORTABLE_COLUMNS = ['display_name', 'open_tickets', 'open_prs', 'last_activity_at'] as const;
type SortColumn = (typeof SORTABLE_COLUMNS)[number];

export async function getTeamActivity(
  sortBy?: string | null,
  ascending = false,
): Promise<TeamActivity[]> {
  const column = SORTABLE_COLUMNS.includes(sortBy as SortColumn) ? (sortBy as SortColumn) : 'last_activity_at';

  const { data, error } = await supabase
    .from('team_activity')
    .select('*')
    .order(column, { ascending, nullsFirst: false });

  if (error) throw new Error(`Failed to load team activity: ${error.message}`);
  return data;
}
