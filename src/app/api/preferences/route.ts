import { NextResponse } from 'next/server';
import { getPreferences, upsertPreferences } from '@/repositories/preferences';

export async function GET() {
  try {
    const prefs = await getPreferences();
    return NextResponse.json(prefs);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { theme_mode, accent_color } = body;
    await upsertPreferences({ theme_mode, accent_color });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
