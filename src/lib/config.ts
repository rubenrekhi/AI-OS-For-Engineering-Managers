import { supabase } from './supabase';
import type { Engineer, TeamConfig } from '@/types/database';

// Module-level cache — persists for the lifetime of the serverless function instance 
let cachedConfig: TeamConfig | null = null;
let cachedEngineers: Engineer[] | null = null;

export async function getTeamConfig(): Promise<TeamConfig> {
  if (cachedConfig) return cachedConfig;

  const { data, error } = await supabase
    .from('team_config')
    .select('*')
    .single();

  if (error) throw new Error(`Failed to load team config: ${error.message}`);

  cachedConfig = data;
  return data;
}

export async function getEngineers(): Promise<Engineer[]> {
  if (cachedEngineers) return cachedEngineers;

  const { data, error } = await supabase
    .from('engineers')
    .select('*')
    .eq('is_active', true);

  if (error) throw new Error(`Failed to load engineers: ${error.message}`);

  cachedEngineers = data;
  return data;
}

// Called at the start of each cron run to force a fresh read
export function invalidateCache() {
  cachedConfig = null;
  cachedEngineers = null;
}
