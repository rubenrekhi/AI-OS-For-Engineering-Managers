import { NextResponse } from 'next/server';
import { getDashboardMetrics } from '@/repositories/metrics';
import { enrichMetrics } from '@/services/dashboard';

export async function GET() {
  try {
    const data = await getDashboardMetrics();
    return NextResponse.json(enrichMetrics(data));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
