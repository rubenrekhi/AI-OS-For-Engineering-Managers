import { supabase } from '@/lib/supabase';
import type { BlockedItem } from '@/types/database';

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
