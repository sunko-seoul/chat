import { NextResponse, type NextRequest } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { validateRiidoConnection, type RiidoConfig } from '@/lib/connectors/ruido';
import type { Json } from '@/types/database';

export const runtime = 'nodejs';

/**
 * POST /api/connections/ruido
 * 뤼이도는 OAuth가 아닌 API Key 기반 — 프론트에서 키와 ID를 입력받아 저장.
 *
 * 요청: { api_key: string, workspace_id: string, team_id: string }
 * 응답: 201 { connected: true }
 */
export async function POST(req: NextRequest) {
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

  const body = (await req.json().catch(() => null)) as {
    api_key?: string;
    workspace_id?: string;
    team_id?: string;
  } | null;

  const apiKey = body?.api_key?.trim();
  const workspaceId = body?.workspace_id?.trim();
  const teamId = body?.team_id?.trim();

  if (!apiKey) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: 'api_key가 필요합니다.' } },
      { status: 400 },
    );
  }

  if (!workspaceId || !teamId) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: 'workspace_id와 team_id가 필요합니다.' } },
      { status: 400 },
    );
  }

  // 연결 검증 — API 호출로 키와 ID 유효성 확인
  const config: RiidoConfig = {
    auth_type: 'api_key',
    workspace_id: workspaceId,
    team_id: teamId,
  };

  const validation = await validateRiidoConnection(apiKey, config);
  if (!validation.valid) {
    return NextResponse.json(
      { error: { code: 'VALIDATION_FAILED', message: validation.error } },
      { status: 400 },
    );
  }

  // API Key는 service_role로 저장 (토큰 컬럼 권한)
  const admin = createServiceClient();
  const { error } = await admin.from('data_source_connections').upsert(
    {
      user_id: user.id,
      source_type: 'ruido',
      access_token: apiKey,
      refresh_token: null,
      config: config as unknown as Json,
      synced_at: null,
    },
    { onConflict: 'user_id,source_type' },
  );

  if (error) {
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: error.message } },
      { status: 500 },
    );
  }

  return NextResponse.json({ connected: true }, { status: 201 });
}
