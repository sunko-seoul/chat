import { NextResponse, type NextRequest } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import type { SourceType } from '@/types/database';

export const runtime = 'nodejs';
export const maxDuration = 60;

const VALID_SOURCES: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido'];

function isValidSource(s: string): s is SourceType {
  return (VALID_SOURCES as string[]).includes(s);
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  workspace_id?: string;
  team?: { id: string; name: string };
  authed_user?: { access_token?: string };
  scope?: string;
  bot_user_id?: string;
}

async function exchangeNotionCode(
  code: string,
  redirectUri: string,
): Promise<TokenResponse> {
  const basic = Buffer.from(
    `${process.env.NOTION_CLIENT_ID}:${process.env.NOTION_CLIENT_SECRET}`,
  ).toString('base64');

  const res = await fetch('https://api.notion.com/v1/oauth/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!res.ok) throw new Error(`Notion token exchange failed: ${res.status}`);
  return (await res.json()) as TokenResponse;
}

async function exchangeSlackCode(
  code: string,
  redirectUri: string,
): Promise<TokenResponse> {
  const params = new URLSearchParams({
    client_id: process.env.SLACK_CLIENT_ID ?? '',
    client_secret: process.env.SLACK_CLIENT_SECRET ?? '',
    code,
    redirect_uri: redirectUri,
  });

  const res = await fetch('https://slack.com/api/oauth.v2.access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  if (!res.ok) throw new Error(`Slack token exchange failed: ${res.status}`);
  const data = (await res.json()) as TokenResponse & { ok?: boolean };
  if (!data.ok) throw new Error('Slack OAuth not ok');
  return data;
}

async function exchangeGoogleCode(
  code: string,
  redirectUri: string,
): Promise<TokenResponse> {
  const params = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID ?? '',
    client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  if (!res.ok) throw new Error(`Google token exchange failed: ${res.status}`);
  return (await res.json()) as TokenResponse;
}

/**
 * OAuth 콜백: 토큰 교환 → DB 저장 → /settings/connections로 리다이렉트
 * 동기화(임베딩 인덱싱)는 백그라운드로 트리거하지 않고 별도 엔드포인트로 분리 가능.
 * 본 MVP는 토큰만 저장하고, 첫 사용 시 lazy하게 가져오는 방식으로 시작.
 */
export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ source_type: string }> },
) {
  const { source_type } = await ctx.params;
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin;
  const failUrl = `${origin}/settings/connections?source=${source_type}&status=error`;
  const okUrl = `${origin}/settings/connections?source=${source_type}&status=success`;

  if (!isValidSource(source_type)) {
    return NextResponse.redirect(failUrl);
  }

  const url = req.nextUrl;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookieState = req.cookies.get(`oauth_state_${source_type}`)?.value;

  if (!code || !state || state !== cookieState) {
    return NextResponse.redirect(failUrl);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login`);
  }

  // state 형식: `${user.id}:${nonce}`
  const [stateUserId] = state.split(':');
  if (stateUserId !== user.id) {
    return NextResponse.redirect(failUrl);
  }

  const redirectUri = `${origin}/api/connections/${source_type}/callback`;

  try {
    let tokenData: TokenResponse;
    switch (source_type) {
      case 'notion':
        tokenData = await exchangeNotionCode(code, redirectUri);
        break;
      case 'slack':
        tokenData = await exchangeSlackCode(code, redirectUri);
        break;
      case 'google_calendar':
        tokenData = await exchangeGoogleCode(code, redirectUri);
        break;
      case 'ruido':
        // 뤼이도는 OAuth 경로를 사용하지 않음
        return NextResponse.redirect(failUrl);
    }

    const accessToken =
      source_type === 'slack'
        ? tokenData.authed_user?.access_token ?? tokenData.access_token
        : tokenData.access_token;

    // OAuth 토큰은 service_role로 저장 (RLS 우회 + 토큰 컬럼 권한 확보)
    const admin = createServiceClient();
    const { error } = await admin.from('data_source_connections').upsert(
      {
        user_id: user.id,
        source_type,
        access_token: accessToken,
        refresh_token: tokenData.refresh_token ?? null,
        config: {
          workspace_id: tokenData.workspace_id,
          team: tokenData.team,
          scope: tokenData.scope,
        },
        synced_at: null,
      },
      { onConflict: 'user_id,source_type' },
    );

    if (error) {
      console.error('connection upsert failed', error);
      return NextResponse.redirect(failUrl);
    }

    // state 쿠키 제거
    const res = NextResponse.redirect(okUrl);
    res.cookies.delete(`oauth_state_${source_type}`);
    return res;
  } catch (err) {
    console.error(`${source_type} oauth callback error`, err);
    return NextResponse.redirect(failUrl);
  }
}
