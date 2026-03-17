import { supabase } from '@/lib/supabase';
import type { UserPreferences } from '@/types/database';

const DEFAULTS: Pick<UserPreferences, 'theme_mode' | 'accent_color'> = {
  theme_mode: 'dark',
  accent_color: 'Grey',
};

export async function getPreferences(): Promise<Pick<UserPreferences, 'theme_mode' | 'accent_color'>> {
  const { data, error } = await supabase
    .from('user_preferences')
    .select('theme_mode, accent_color')
    .single();

  if (error) return DEFAULTS;
  return data;
}

export async function upsertPreferences(
  prefs: Partial<Pick<UserPreferences, 'theme_mode' | 'accent_color'>>,
): Promise<void> {
  const { error } = await supabase
    .from('user_preferences')
    .upsert({ id: 1, ...prefs, updated_at: new Date().toISOString() });

  if (error) throw new Error(`Failed to save preferences: ${error.message}`);
}
