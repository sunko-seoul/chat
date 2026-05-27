import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { SourceType } from '@/types/database';

export const runtime = 'nodejs';

const ALL_SOURCES: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido'];

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' } },
      { status: 401 },
    );
  }

  const { data, error } = await supabase
    .from('data_source_connections')
    .select('source_type, synced_at');

  if (error) {
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: error.message } },
      { status: 500 },
    );
  }

  const connectedMap = new Map((data ?? []).map((c) => [c.source_type, c.synced_at]));

  const connections = ALL_SOURCES.map((s) => ({
    source_type: s,
    connected: connectedMap.has(s),
    synced_at: connectedMap.get(s) ?? null,
  }));

  return NextResponse.json({ connections });
}
