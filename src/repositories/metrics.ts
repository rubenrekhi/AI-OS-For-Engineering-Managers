import { supabase } from '@/lib/supabase';
import type { DashboardMetrics } from '@/types/database';

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const { data, error } = await supabase
    .from('dashboard_metrics')
    .select('*')
    .single();

  if (error) throw new Error(`Failed to load dashboard metrics: ${error.message}`);
  return data;
}
