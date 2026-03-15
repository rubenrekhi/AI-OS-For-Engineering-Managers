import { NextResponse } from 'next/server';
import { getBlockedItems } from '@/repositories/blockers';

export async function GET() {
  try {
    const data = await getBlockedItems();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
