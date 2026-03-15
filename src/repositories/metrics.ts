import { supabase } from '@/lib/supabase';
import type { DashboardMetrics } from '@/types/database';

export async function updateDashboardMetrics(
  metrics: Omit<DashboardMetrics, 'id' | 'synced_at'>,
): Promise<void> {
  const { data: existing } = await supabase.from('dashboard_metrics').select('id').single();
  const { error } = await supabase
    .from('dashboard_metrics')
    .update({ ...metrics, synced_at: new Date().toISOString() })
    .eq('id', existing!.id);
  if (error) throw new Error(`Failed to update dashboard metrics: ${error.message}`);
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const { data, error } = await supabase
    .from('dashboard_metrics')
    .select('*')
    .single();

  if (error) throw new Error(`Failed to load dashboard metrics: ${error.message}`);
  return data;
}
