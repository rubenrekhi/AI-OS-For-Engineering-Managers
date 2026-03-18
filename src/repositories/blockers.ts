import { supabase } from '@/lib/supabase';
import type { BlockedItem } from '@/types/database';

export async function syncBlockedItems(
  items: Omit<BlockedItem, 'id' | 'synced_at' | 'first_detected_at'>[],
): Promise<void> {
  const now = new Date().toISOString();

  // Read existing first_detected_at values before wiping — these are preserved for
  // blockers that are still active so the "blocked for X days" duration stays accurate.
  const { data: existing } = await supabase
    .from('blocked_items')
    .select('source, source_id, first_detected_at');

  const firstDetectedMap = new Map(
    (existing ?? []).map((row) => [`${row.source}:${row.source_id}`, row.first_detected_at]),
  );

  // Delete all existing rows (WHERE id IS NOT NULL = all rows, bypasses Supabase's no-WHERE-clause guard)
  const { error: deleteError } = await supabase
    .from('blocked_items')
    .delete()
    .not('id', 'is', null);
  if (deleteError) throw new Error(`Failed to clear blocked items: ${deleteError.message}`);

  if (items.length === 0) return;

  const { error: insertError } = await supabase
    .from('blocked_items')
    .insert(items.map((item) => ({
      ...item,
      synced_at: now,
      first_detected_at: firstDetectedMap.get(`${item.source}:${item.source_id}`) ?? now,
    })));
  if (insertError) throw new Error(`Failed to insert blocked items: ${insertError.message}`);
}

export type BlockedItemWithStaleness = BlockedItem & { stale_hours: number | null };

export async function getBlockedItems(): Promise<BlockedItemWithStaleness[]> {
  const { data, error } = await supabase.from('blocked_items').select('*');

  if (error) throw new Error(`Failed to load blocked items: ${error.message}`);

  const now = Date.now();
  return data.map((item) => ({
    ...item,
    stale_hours: item.last_activity_at
      ? Math.floor((now - new Date(item.last_activity_at).getTime()) / (1000 * 60 * 60))
      : null,
  }));
}
