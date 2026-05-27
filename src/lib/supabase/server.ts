import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database';

/**
 * 서버 컴포넌트/Route Handler/Server Action에서 사용하는 Supabase 클라이언트.
 * Next.js cookies() API를 통해 세션 쿠키를 읽고 쓴다.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server Components에서는 set이 호출될 수 없음 — middleware에서 갱신 처리
          }
        },
      },
    },
  );
}

/**
 * service_role 키를 사용하는 관리자용 클라이언트.
 * RLS를 우회하므로 서버에서만 사용하고, 사용자 입력으로 직접 호출하지 말 것.
 */
export function createServiceClient() {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll: () => [],
        setAll: () => {},
      },
    },
  );
}
