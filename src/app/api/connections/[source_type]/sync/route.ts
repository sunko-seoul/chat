import { NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import type { SourceType } from '@/types/database';

export const runtime = 'nodejs';
export const maxDuration = 60;

const VALID_SOURCES: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido'];

function isValidSource(s: string): s is SourceType {
  return (VALID_SOURCES as string[]).includes(s);
}

/**
 * POST /api/connections/[source_type]/sync
 * 인덱싱 동기화 트리거. notion/slack은 실제 페치+임베딩,
 * google_calendar/ruido는 실시간 조회 방식이라 synced_at만 갱신.
 *
 * MVP: notion/slack의 실제 페치+임베딩 로직은 후속 PR에서 구현.
 * 본 라우트는 synced_at 갱신과 응답 셰입만 정의한다.
 */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ source_type: string }> },
) {
  const { source_type } = await ctx.params;

  if (!isValidSource(source_type)) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: '알 수 없는 source_type' } },
      { status: 400 },
    );
  }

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

  // 토큰 컬럼 접근은 service_role로만 (authenticated 역할은 access_token SELECT 권한 없음)
  const admin = createServiceClient();
  const { data: conn } = await admin
    .from('data_source_connections')
    .select('id, access_token')
    .eq('user_id', user.id)
    .eq('source_type', source_type)
    .maybeSingle();

  if (!conn) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: '연결되지 않은 소스입니다.' } },
      { status: 404 },
    );
  }

  // TODO: notion/slack — fetch pages/messages, embed via createEmbedding,
  // upsert into document_chunks. (후속 PR)
  const now = new Date().toISOString();
  await admin
    .from('data_source_connections')
    .update({ synced_at: now })
    .eq('id', conn.id);

  return NextResponse.json({ source_type, synced_at: now });
}
