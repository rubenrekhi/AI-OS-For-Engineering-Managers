import { supabase } from '@/lib/supabase';
import type { WeeklyReport } from '@/types/database';

export async function createWeeklyReport(
  reportingPeriodStart: Date,
  reportingPeriodEnd: Date,
): Promise<string> {
  const { data, error } = await supabase
    .from('weekly_reports')
    .insert({
      status: 'generating',
      reporting_period_start: reportingPeriodStart.toISOString(),
      reporting_period_end: reportingPeriodEnd.toISOString(),
    })
    .select('id')
    .single();
  if (error) throw new Error(`Failed to create weekly report: ${error.message}`);
  return data.id;
}

export async function updateWeeklyReport(
  reportId: string,
  updates: Partial<Pick<WeeklyReport, 'report_data' | 'status' | 'error_message' | 'generation_time_ms' | 'model_used'>>,
): Promise<void> {
  const { error } = await supabase
    .from('weekly_reports')
    .update(updates)
    .eq('id', reportId);
  if (error) throw new Error(`Failed to update weekly report: ${error.message}`);
}

export async function getWeeklyReport(reportId: string): Promise<WeeklyReport> {
  const { data, error } = await supabase
    .from('weekly_reports')
    .select('*')
    .eq('id', reportId)
    .single();
  if (error) throw new Error(`Failed to get weekly report: ${error.message}`);
  return data;
}

export async function getAllWeeklyReports(): Promise<WeeklyReport[]> {
  const { data, error } = await supabase
    .from('weekly_reports')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to list weekly reports: ${error.message}`);
  return data ?? [];
}

export async function getLatestWeeklyReport(): Promise<WeeklyReport | null> {
  const { data, error } = await supabase
    .from('weekly_reports')
    .select('*')
    .eq('status', 'completed')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  if (error && error.code !== 'PGRST116') throw new Error(`Failed to get latest report: ${error.message}`);
  return data ?? null;
}
