import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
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

  // 소유권은 RLS로 격리되지만 명시적으로 확인
  const { data: conv } = await supabase
    .from('conversations')
    .select('id')
    .eq('id', id)
    .maybeSingle();

  if (!conv) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: '대화를 찾을 수 없습니다.' } },
      { status: 404 },
    );
  }

  const { data, error } = await supabase
    .from('messages')
    .select('id, role, content, sources, created_at')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: error.message } },
      { status: 500 },
    );
  }

  return NextResponse.json({ messages: data ?? [] });
}
