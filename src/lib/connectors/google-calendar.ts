/**
 * Google Calendar API 직접 호출.
 * access_token은 data_source_connections에 저장된 것을 사용.
 * 토큰 만료 시 refresh_token으로 갱신 — 본 MVP는 401 시 그대로 에러 반환.
 */

export interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  htmlLink?: string;
}

const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  options: { maxResults?: number; calendarId?: string } = {},
): Promise<CalendarEvent[]> {
  const calendarId = options.calendarId ?? 'primary';
  const now = new Date().toISOString();
  const twoWeeksLater = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const url = new URL(`${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set('timeMin', now);
  url.searchParams.set('timeMax', twoWeeksLater);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', String(options.maxResults ?? 10));

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Google Calendar API error: ${res.status}`);
  }

  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
      location?: string;
      htmlLink?: string;
    }>;
  };

  return (data.items ?? []).map((item) => ({
    id: item.id,
    summary: item.summary ?? '(제목 없음)',
    start: item.start?.dateTime ?? item.start?.date ?? '',
    end: item.end?.dateTime ?? item.end?.date ?? '',
    location: item.location,
    htmlLink: item.htmlLink,
  }));
}
