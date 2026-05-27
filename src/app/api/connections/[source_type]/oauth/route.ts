import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { SourceType } from '@/types/database';

export const runtime = 'nodejs';

const VALID_SOURCES: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido'];

function isValidSource(s: string): s is SourceType {
  return (VALID_SOURCES as string[]).includes(s);
}

function buildRedirectUri(req: NextRequest, sourceType: SourceType): string {
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin;
  return `${origin}/api/connections/${sourceType}/callback`;
}

/**
 * GET /api/connections/[source_type]/oauth
 * OAuth 인증 URL로 302 리다이렉트.
 * 뤼이도는 OAuth가 아닌 API Key 입력 방식이므로 /settings/connections로 돌려보낸다.
 */
export async function GET(
  req: NextRequest,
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

  const redirectUri = buildRedirectUri(req, source_type);
  // CSRF state는 user.id로 단순 서명 — MVP 수준 (운영 시 nonce + 서명 도입)
  const state = `${user.id}:${crypto.randomUUID()}`;

  let authUrl: string;

  switch (source_type) {
    case 'notion': {
      const u = new URL('https://api.notion.com/v1/oauth/authorize');
      u.searchParams.set('client_id', process.env.NOTION_CLIENT_ID ?? '');
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('owner', 'user');
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('state', state);
      authUrl = u.toString();
      break;
    }
    case 'slack': {
      const u = new URL('https://slack.com/oauth/v2/authorize');
      u.searchParams.set('client_id', process.env.SLACK_CLIENT_ID ?? '');
      u.searchParams.set(
        'user_scope',
        'search:read,channels:history,channels:read,groups:history,groups:read',
      );
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('state', state);
      authUrl = u.toString();
      break;
    }
    case 'google_calendar': {
      const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      u.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID ?? '');
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', 'https://www.googleapis.com/auth/calendar.readonly');
      u.searchParams.set('access_type', 'offline');
      u.searchParams.set('prompt', 'consent');
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('state', state);
      authUrl = u.toString();
      break;
    }
    case 'ruido': {
      // 뤼이도는 OAuth 미지원 — API Key 입력 페이지로 이동
      const origin = process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin;
      return NextResponse.redirect(
        `${origin}/settings/connections?source=ruido&mode=api_key`,
      );
    }
  }

  // state 검증용 쿠키 저장 (10분)
  const res = NextResponse.redirect(authUrl);
  res.cookies.set(`oauth_state_${source_type}`, state, {
    httpOnly: true,
    // localhost HTTP 개발 환경에서도 동작하도록 production에서만 secure 강제.
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });
  return res;
}
