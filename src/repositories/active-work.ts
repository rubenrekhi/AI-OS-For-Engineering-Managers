import { supabase } from '@/lib/supabase';
import type { ActiveWorkItem } from '@/types/database';

type InsertRow = Omit<ActiveWorkItem, 'id' | 'synced_at'>;

export async function replaceActiveWork(rows: InsertRow[]): Promise<void> {
  const { error: delErr } = await supabase
    .from('active_work')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000');
  if (delErr) throw new Error(`Failed to clear active_work: ${delErr.message}`);

  if (rows.length === 0) return;
  const synced_at = new Date().toISOString();
  const { error } = await supabase
    .from('active_work')
    .insert(rows.map(r => ({ ...r, synced_at })));
  if (error) throw new Error(`Failed to insert active_work: ${error.message}`);
}

export async function getAllActiveWork(): Promise<ActiveWorkItem[]> {
  const { data, error } = await supabase.from('active_work').select('*');
  if (error) throw new Error(`Failed to load active_work: ${error.message}`);
  return data;
}
