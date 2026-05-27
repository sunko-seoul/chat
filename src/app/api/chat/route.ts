import { NextResponse, type NextRequest } from 'next/server';
import {
  streamText,
  type UIMessage,
  convertToModelMessages,
} from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { createClient } from '@/lib/supabase/server';
import { searchUserDocuments, chunksToContext } from '@/lib/rag/search';
import { fetchRealtimeContext } from '@/lib/connectors/realtime';
import type { ChatUIMessage } from '@/lib/chat-types';
import type { MessageSource, SourceType } from '@/types/database';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface ChatBody {
  conversation_id?: string | null;
  message?: string;
  source_filter?: SourceType[];
  // Vercel AI SDK useChat 호환: messages 배열로도 받을 수 있음
  messages?: UIMessage[];
}

const SYSTEM_PROMPT = `당신은 사내 데이터를 통합 검색하여 답변하는 AI 비서입니다.

규칙:
1. 제공된 컨텍스트(Notion, Slack, Google Calendar, 뤼이도)를 우선 근거로 답한다.
2. 컨텍스트에 없는 사실을 추측해서 만들지 않는다. 모르면 "관련 데이터를 찾지 못했습니다"라고 답한다.
3. 답변 마지막에 사용한 출처 번호([1], [2] 등)를 본문 안에서 명시한다.
4. 항상 한국어로 답변한다.
5. 일정/할일 같은 시간 정보는 현재 시각 기준으로 해석한다.`;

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

  const body = (await req.json()) as ChatBody;

  // useChat 호환: messages 배열에서 마지막 user 메시지 추출
  let userMessage = body.message?.trim();
  if (!userMessage && body.messages?.length) {
    const last = body.messages[body.messages.length - 1];
    if (last.role === 'user') {
      userMessage = last.parts
        .filter((p) => p.type === 'text')
        .map((p) => ('text' in p ? p.text : ''))
        .join('')
        .trim();
    }
  }

  if (!userMessage) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: 'message가 비어 있습니다.' } },
      { status: 400 },
    );
  }

  // 대화 확보 (없으면 새로 생성)
  let conversationId = body.conversation_id ?? null;
  if (!conversationId) {
    const { data: newConv, error: convErr } = await supabase
      .from('conversations')
      .insert({
        user_id: user.id,
        title: userMessage.slice(0, 40),
      })
      .select('id')
      .single();

    if (convErr || !newConv) {
      return NextResponse.json(
        { error: { code: 'INTERNAL_ERROR', message: '대화 생성 실패' } },
        { status: 500 },
      );
    }
    conversationId = newConv.id;
  } else {
    // 소유권 검증 (RLS가 보호하지만 명시 확인)
    const { data: ownCheck } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .maybeSingle();
    if (!ownCheck) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: '대화를 찾을 수 없습니다.' } },
        { status: 404 },
      );
    }
  }

  // user 메시지 저장 (DB 장애가 스트림을 막지 않도록 non-blocking)
  try {
    const { error: userMsgErr } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      role: 'user',
      content: userMessage,
      sources: [],
    });
    if (userMsgErr) {
      console.error('[chat] user message insert failed:', userMsgErr.message);
    }
  } catch (err) {
    console.error('[chat] user message insert threw:', err);
  }

  // 1) 임베딩 검색 (Notion / Slack 등 인덱싱된 소스)
  const indexedFilter = (body.source_filter ?? [
    'notion',
    'slack',
    'google_calendar',
    'ruido',
  ]).filter((s) => s === 'notion' || s === 'slack') as SourceType[];

  const chunks = indexedFilter.length
    ? await searchUserDocuments(supabase, {
        query: userMessage,
        sourceFilter: indexedFilter,
        limit: 5,
      }).catch((err) => {
        console.error('[chat] embedding search failed (graceful skip):', err.message);
        return [];
      })
    : [];

  // 2) 실시간 소스 (Google Calendar / 뤼이도)
  const realtime = await fetchRealtimeContext(supabase, {
    userId: user.id,
    sources: (body.source_filter ?? ['google_calendar', 'ruido']).filter(
      (s) => s === 'google_calendar' || s === 'ruido',
    ) as SourceType[],
    query: userMessage,
  });

  // 3) 컨텍스트 결합
  const { contextBlock: indexedCtx, sources: indexedSources } = chunksToContext(chunks);
  const allSources: MessageSource[] = [...indexedSources, ...realtime.sources];

  const fullContext =
    `## 사내 데이터 컨텍스트\n\n${indexedCtx}` +
    (realtime.contextBlock ? `\n\n## 실시간 데이터\n\n${realtime.contextBlock}` : '');

  // 4) 이전 대화 히스토리 (최근 10턴)
  const { data: history } = await supabase
    .from('messages')
    .select('role, content')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(10);

  const historyMessages = (history ?? [])
    .reverse()
    .slice(0, -1) // 방금 저장한 user 메시지 제외
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  // 5) LLM 스트리밍 (AI Gateway 경유 Claude)
  // AI SDK 6: convertToModelMessages는 async
  const modelMessages = await convertToModelMessages([
    ...historyMessages.map((m) => ({
      id: crypto.randomUUID(),
      role: m.role,
      parts: [{ type: 'text' as const, text: m.content }],
    })),
    {
      id: crypto.randomUUID(),
      role: 'user' as const,
      parts: [{ type: 'text' as const, text: userMessage }],
    },
  ]);

  // 5) LLM 스트리밍 + DB 저장
  // messageMetadata 콜백으로 conversation_id와 sources를 message.metadata에 attach.
  // 클라이언트 useChat.ts는 chat.messages의 metadata.conversation_id를 감시해
  // 첫 turn URL 갱신에 사용하고, getMessageSources()는 metadata.sources를 읽는다.
  const result = streamText({
    model: anthropic('claude-sonnet-4-6'),
    system: `${SYSTEM_PROMPT}\n\n현재 시각: ${new Date().toISOString()}\n\n${fullContext}`,
    messages: modelMessages,
    onFinish: async ({ text }) => {
      // DB 저장 실패해도 클라이언트에는 이미 응답이 전달되었으므로 스트림은 정상 종료.
      try {
        const { error: assistantMsgErr } = await supabase.from('messages').insert({
          conversation_id: conversationId!,
          role: 'assistant',
          content: text,
          sources: allSources,
        });
        if (assistantMsgErr) {
          console.error('[chat] assistant message insert failed:', assistantMsgErr.message);
        }
      } catch (err) {
        console.error('[chat] assistant message insert threw:', err);
      }
      try {
        const { error: convUpdateErr } = await supabase
          .from('conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversationId!);
        if (convUpdateErr) {
          console.error('[chat] conversation updated_at update failed:', convUpdateErr.message);
        }
      } catch (err) {
        console.error('[chat] conversation updated_at update threw:', err);
      }
    },
  });

  return result.toUIMessageStreamResponse<ChatUIMessage>({
    messageMetadata: ({ part }) => {
      // `start` part → conversation_id를 즉시 attach해 첫 chunk에서 URL 갱신 가능.
      if (part.type === 'start') {
        return { conversation_id: conversationId! };
      }
      // `finish` part → sources를 attach해 렌더링에 사용.
      if (part.type === 'finish') {
        return { conversation_id: conversationId!, sources: allSources };
      }
      return undefined;
    },
  });
}
