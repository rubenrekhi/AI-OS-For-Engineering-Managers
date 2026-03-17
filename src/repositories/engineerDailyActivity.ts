import { supabase } from '@/lib/supabase';
import type { EngineerDailyActivity } from '@/types/database';

export async function upsertDailyActivity(
  rows: Omit<EngineerDailyActivity, 'id' | 'synced_at'>[],
): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await supabase
    .from('engineer_daily_activity')
    .upsert(
      rows.map((r) => ({ ...r, synced_at: new Date().toISOString() })),
      { onConflict: 'engineer_id,date' },
    );
  if (error) throw new Error(`Failed to upsert engineer_daily_activity: ${error.message}`);
}

// Seeds future weekdays with score=0, skipping any rows that already exist.
export async function seedWeekDays(dates: string[], engineerIds: string[]): Promise<void> {
  if (dates.length === 0 || engineerIds.length === 0) return;
  const rows = dates.flatMap((date) =>
    engineerIds.map((engineer_id) => ({
      engineer_id,
      date,
      score: 0,
      synced_at: new Date().toISOString(),
    })),
  );
  const { error } = await supabase
    .from('engineer_daily_activity')
    .upsert(rows, { onConflict: 'engineer_id,date', ignoreDuplicates: true });
  if (error) throw new Error(`Failed to seed week days: ${error.message}`);
}

// Returns all daily activity rows for Mon–Fri of the week that contains mondayDate.
export async function getDailyActivityForWeek(
  mondayDate: string,
): Promise<EngineerDailyActivity[]> {
  const monday = new Date(`${mondayDate}T00:00:00.000Z`);
  const friday = new Date(monday);
  friday.setUTCDate(monday.getUTCDate() + 4);
  const fridayStr = friday.toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('engineer_daily_activity')
    .select('*')
    .gte('date', mondayDate)
    .lte('date', fridayStr)
    .order('date', { ascending: true });

  if (error) throw new Error(`Failed to load engineer_daily_activity: ${error.message}`);
  return data;
}
