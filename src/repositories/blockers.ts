import { supabase } from '@/lib/supabase';
import type { BlockedItem } from '@/types/database';

export async function replaceBlockedItems(
  items: Omit<BlockedItem, 'id' | 'synced_at'>[],
): Promise<void> {
  // Delete all existing rows (WHERE id IS NOT NULL = all rows, bypasses Supabase's no-WHERE-clause guard)
  const { error: deleteError } = await supabase
    .from('blocked_items')
    .delete()
    .not('id', 'is', null);
  if (deleteError) throw new Error(`Failed to clear blocked items: ${deleteError.message}`);

  if (items.length === 0) return;

  const { error: insertError } = await supabase
    .from('blocked_items')
    .insert(items.map((item) => ({ ...item, synced_at: new Date().toISOString() })));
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
