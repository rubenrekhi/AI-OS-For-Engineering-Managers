import { supabase } from '@/lib/supabase';
import type { Engineer, TeamConfig } from '@/types/database';

export async function getTeamConfig(): Promise<TeamConfig> {
  const { data, error } = await supabase
    .from('team_config')
    .select('*')
    .single();

  if (error) throw new Error(`Failed to load team config: ${error.message}`);
  return data;
}

export async function getEngineers(): Promise<Engineer[]> {
  const { data, error } = await supabase
    .from('engineers')
    .select('*')
    .eq('is_active', true);

  if (error) throw new Error(`Failed to load engineers: ${error.message}`);
  return data;
}
