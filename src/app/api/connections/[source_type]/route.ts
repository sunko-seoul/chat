import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { SourceType } from '@/types/database';

export const runtime = 'nodejs';

const VALID_SOURCES: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido'];

function isValidSource(s: string): s is SourceType {
  return (VALID_SOURCES as string[]).includes(s);
}

/**
 * DELETE /api/connections/[source_type]
 * 연결 해제 — 토큰 폐기 + 관련 document_chunks 삭제.
 */
export async function DELETE(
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

  // 연결 삭제
  const { error: delConnErr } = await supabase
    .from('data_source_connections')
    .delete()
    .eq('user_id', user.id)
    .eq('source_type', source_type);

  if (delConnErr) {
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: delConnErr.message } },
      { status: 500 },
    );
  }

  // 인덱싱된 청크 삭제
  await supabase
    .from('document_chunks')
    .delete()
    .eq('user_id', user.id)
    .eq('source_type', source_type);

  return new NextResponse(null, { status: 204 });
}
