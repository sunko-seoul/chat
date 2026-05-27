import type { Database, MessageSource, SourceType } from '@/types/database';
import { createServiceClient } from '@/lib/supabase/server';
import { fetchGoogleCalendarEvents } from './google-calendar';
import { fetchRuidoTasks, type RiidoConfig } from './ruido';

// 첫 번째 인자는 호환성을 위해 받지만 토큰 접근에는 service client를 사용한다.
// authenticated 역할은 access_token 컬럼 SELECT 권한이 없기 때문.
type AnySupabase = unknown;

/**
 * 실시간 소스(Google Calendar / 뤼이도)의 컨텍스트를 가져온다.
 * 임베딩 인덱스를 거치지 않고 API를 직접 호출한다.
 *
 * SECURITY: OAuth 토큰 컬럼은 service_role만 SELECT 가능하므로 내부에서
 * createServiceClient()를 사용한다. 호출자의 user_id를 명시 인자로 받아
 * RLS 우회 권한에 대한 격리를 유지한다.
 */
export async function fetchRealtimeContext(
  _userSupabase: AnySupabase,
  params: {
    userId: string;
    sources: SourceType[];
    query: string;
  },
): Promise<{ contextBlock: string; sources: MessageSource[] }> {
  const blocks: string[] = [];
  const sources: MessageSource[] = [];

  if (!params.sources.length) {
    return { contextBlock: '', sources: [] };
  }

  // 토큰 컬럼 접근은 service_role로만. user_id로 격리.
  const admin = createServiceClient();
  const { data: connections } = await admin
    .from('data_source_connections')
    .select('source_type, access_token, refresh_token, config')
    .eq('user_id', params.userId)
    .in('source_type', params.sources);

  if (!connections?.length) {
    return { contextBlock: '', sources: [] };
  }

  for (const conn of connections) {
    if (conn.source_type === 'google_calendar' && conn.access_token) {
      try {
        const events = await fetchGoogleCalendarEvents(conn.access_token);
        if (events.length) {
          blocks.push(
            '### Google Calendar (다가오는 이벤트)\n' +
              events
                .map(
                  (e) =>
                    `- ${e.start} ~ ${e.end} ${e.summary}${e.location ? ` @ ${e.location}` : ''}`,
                )
                .join('\n'),
          );
          for (const e of events) {
            sources.push({
              source_type: 'google_calendar',
              source_id: e.id,
              title: e.summary,
              url: e.htmlLink,
              snippet: `${e.start} - ${e.summary}`,
            });
          }
        }
      } catch (err) {
        console.error('google_calendar fetch failed', err);
      }
    } else if (conn.source_type === 'ruido' && conn.access_token) {
      try {
        const riidoConfig = conn.config as RiidoConfig | null;
        const tasks = await fetchRuidoTasks(conn.access_token, riidoConfig ?? undefined);
        if (tasks.length) {
          blocks.push(
            '### 뤼이도 (업무 현황)\n' +
              tasks
                .map((t) => {
                  const prefix = t.key_number ? `[${t.key_number}] ` : '';
                  const statusLabel = t.status_name ?? t.status;
                  const assignee = t.assignee ? ` (담당: ${t.assignee})` : '';
                  const due = t.due_date ? ` (마감 ${t.due_date})` : '';
                  return `- ${prefix}${t.title} [${statusLabel}]${assignee}${due}`;
                })
                .join('\n'),
          );
          for (const t of tasks) {
            sources.push({
              source_type: 'ruido',
              source_id: t.id,
              title: t.key_number ? `${t.key_number} ${t.title}` : t.title,
              snippet: t.title,
            });
          }
        }
      } catch (err) {
        console.error('ruido fetch failed', err);
      }
    }
  }

  return { contextBlock: blocks.join('\n\n'), sources };
}
