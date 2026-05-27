# Backend API 계약

작성일: 2026-05-27
대상: frontend-dev, qa-inspector

본 문서는 백엔드가 노출하는 API 엔드포인트와 응답 형식을 정의한다.
값 변환 원칙: DB는 `snake_case`, API 응답은 그대로 `snake_case`를 유지한다 (Supabase 기본 동작).
프론트엔드 컴포넌트 내부에서 필요 시 `camelCase`로 매핑한다.

---

## 인증

모든 API는 Supabase 세션 쿠키를 통해 인증된다. 비로그인 요청은 `401 Unauthorized`를 반환한다.
프론트엔드는 `src/lib/supabase/client.ts`의 `createClient()`로 fetch 호출, 또는 동일 도메인 `/api/*` 호출 시 자동으로 쿠키가 전달된다.

---

## 데이터 모델

### conversations
```ts
{
  id: string;             // uuid
  user_id: string;        // uuid (auth.users.id)
  title: string;
  created_at: string;     // ISO 8601
  updated_at: string;
}
```

### messages
```ts
{
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  sources: MessageSource[];   // assistant 응답에만 채워짐
  created_at: string;
}

type MessageSource = {
  source_type: 'notion' | 'slack' | 'google_calendar' | 'ruido';
  source_id: string;
  title?: string;
  url?: string;
  snippet?: string;
};
```

### data_source_connections
```ts
{
  id: string;
  user_id: string;
  source_type: 'notion' | 'slack' | 'google_calendar' | 'ruido';
  config: Record<string, unknown>;
  synced_at: string | null;
  created_at: string;
  // access_token / refresh_token은 API 응답에서 절대 노출하지 않음
}
```

---

## 엔드포인트

### 1. `POST /api/chat`

스트리밍 채팅 응답. Vercel AI SDK `streamText` 기반 SSE 형식.

**요청**
```json
{
  "conversation_id": "uuid | null",
  "message": "사용자 질문 텍스트",
  "source_filter": ["notion", "slack"]  // 선택, 미지정 시 전체
}
```

**응답 (스트리밍 — AI SDK v6 UI Message Stream, data part 프로토콜)**
- `Content-Type: text/event-stream`
- 서버는 `createUIMessageStream` + `createUIMessageStreamResponse` 패턴 사용 (`messageMetadata` 콜백 X)
- 스트림 시작 시 **transient** `data-conversation` part 발행:
  `writer.write({ type: 'data-conversation', data: { conversation_id }, transient: true })`
  → `useChat`의 `onData(part)` 콜백으로만 수신, `message.parts`에 누적되지 않음
- 텍스트 청크는 `result.toUIMessageStream()`을 `writer.merge()`로 흘려보냄
- 응답 종료 직전 **persistent** `data-sources` part 발행 (id 고정):
  `writer.write({ type: 'data-sources', id: 'sources-<conv>-<ts>', data: { sources: MessageSource[] } })`
  → assistant `message.parts[]`에 영구 부착, `getMessageSources(message)`로 조회
- 완료 시 `messages` 테이블에 user/assistant 양쪽이 저장된다

**에러**
- `401` — 비로그인
- `400` — `message` 누락 또는 빈 문자열
- `404` — `conversation_id`가 본인 소유 아님 / 존재하지 않음 (RLS 격리로 NOT_FOUND로 처리)
- `500` — RAG 검색 / LLM 호출 실패

**프론트엔드 사용 가이드 (AI SDK v6)**
- `@ai-sdk/react`의 `useChat<ChatUIMessage>({ transport })` + `DefaultChatTransport({ api: '/api/chat', body: () => ({ conversation_id, source_filter }) })`
- 메시지 전송: `sendMessage({ text })`
- 로딩 상태: `status === 'streaming' | 'submitted'`
- 신규 대화 ID 수신: `useChat({ onData(part) { if (part.type === 'data-conversation') ... } })`
  → 첫 turn에 서버가 발행하는 transient part로부터 conversation_id를 받아 URL(`?c={uuid}`)에 반영
- 출처(sources) 조회: `getMessageSources(message)` (helper) — `message.parts`의 `data-sources` part 누적 수집
- `ChatUIMessage` 타입은 `src/lib/chat-types.ts` 단일 소스 — `UIMessage<never, { sources, conversation }>` (metadata 미사용, data parts만 사용)

---

### 2. `GET /api/conversations`

대화 목록 조회 (사이드바용). 최근 갱신순.

**응답**
```json
{
  "conversations": [
    { "id": "...", "title": "...", "updated_at": "..." }
  ]
}
```

### 3. `GET /api/conversations/[id]/messages`

특정 대화의 메시지 전체 조회.

**응답**
```json
{
  "messages": [
    { "id": "...", "role": "user", "content": "...", "sources": [], "created_at": "..." }
  ]
}
```

### 4. `DELETE /api/conversations/[id]`

대화 삭제 (cascade로 메시지도 함께 삭제).

---

### 5. `GET /api/connections`

연결된 데이터 소스 목록.

**응답**
```json
{
  "connections": [
    {
      "source_type": "notion",
      "connected": true,
      "synced_at": "2026-05-27T10:00:00Z"
    },
    { "source_type": "slack", "connected": false, "synced_at": null }
  ]
}
```

응답은 항상 4개 소스(`notion`, `slack`, `google_calendar`, `ruido`)를 포함한다.

### 6. `DELETE /api/connections/[source_type]`

연결 해제. 토큰 폐기 + 관련 `document_chunks` 삭제.

**응답**: `204 No Content`

### 7. `GET /api/connections/[source_type]/oauth`

OAuth 시작. 프로바이더 인증 URL로 302 리다이렉트. state 검증용 쿠키(`oauth_state_[source_type]`, 10분 만료)를 함께 설정.

- `notion` / `slack` / `google_calendar` — 정상 OAuth 흐름
- `ruido` — OAuth 미지원, `/settings/connections?source=ruido&mode=api_key`로 리다이렉트

### 8. `GET /api/connections/[source_type]/callback`

OAuth 콜백. 토큰 교환 후 `data_source_connections`에 저장, 초기 동기화 트리거.

**응답**: `302 Redirect` to `/settings/connections?source=[type]&status=success|error`

소스별 구현:
- `notion` — Notion OAuth + 페이지 동기화 (워크스페이스 페이지 임베딩)
- `slack` — Slack OAuth + 메시지 동기화 (참여 채널의 메시지 임베딩)
- `google_calendar` — Google OAuth + 이벤트 조회 (실시간, 동기화 안 함)
- `ruido` — API Key 기반 (Mock 구현, 추후 실제 API 연동)

### 9. `POST /api/connections/ruido`

뤼이도 API Key 등록 (OAuth 대신). 인증된 사용자만 호출 가능.

**요청**: `{ "api_key": "..." }`
**응답**: `201 { "connected": true }`
**에러**: `400 INVALID_INPUT` (api_key 누락), `401 UNAUTHORIZED`, `500 INTERNAL_ERROR`

서버는 `data_source_connections.access_token` 컬럼에 service role로 upsert한다. 토큰은 클라이언트에 절대 노출되지 않는다.

NOTE: 현재 뤼이도 커넥터는 Mock 데이터 반환 (`src/lib/connectors/ruido.ts` 주석 참조).

### 10. `POST /api/connections/[source_type]/sync`

수동 동기화 트리거. 인증된 사용자의 본인 연결만 갱신 가능.

**응답**: `200 { "source_type": "notion", "synced_at": "2026-05-27T10:00:00Z" }`
**에러**: `401 UNAUTHORIZED`, `404 NOT_FOUND` (해당 source_type 연결 없음), `500 INTERNAL_ERROR`

NOTE: 현재 MVP는 `synced_at` 갱신만 수행. notion/slack의 실제 페치+임베딩은 후속 PR에서 구현.

---

## 에러 응답 표준

```json
{
  "error": {
    "code": "UNAUTHORIZED" | "INVALID_INPUT" | "NOT_FOUND" | "INTERNAL_ERROR",
    "message": "사람이 읽을 수 있는 메시지"
  }
}
```

---

## 환경변수 (frontend가 알아야 할 것)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_APP_URL` — 배포 URL (OAuth redirect_uri 구성에 사용). 미설정 시 요청의 `nextUrl.origin`을 fallback으로 사용하므로 로컬 개발은 자동 동작하지만, 운영/프리뷰 환경에서는 반드시 명시해야 OAuth 콜백이 안정적이다.

서버 전용(노출 금지):
- `SUPABASE_SERVICE_ROLE_KEY`
- `ANTHROPIC_API_KEY` (또는 `AI_GATEWAY_API_KEY`)
- `OPENAI_API_KEY` (임베딩용)
- `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET`
- `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `RUIDO_API_KEY` (선택) — 뤼이도 서비스 계정 키. 현재 MVP는 사용자별 API Key를 `data_source_connections.access_token`에 저장하는 방식(`POST /api/connections/ruido`)이므로 필수는 아니다. 공식 API 연동 시 서비스 계정/조직 단위 키가 필요해질 경우 사용한다.
- `RUIDO_API_BASE_URL` (선택) — 뤼이도 API base URL. 미설정 시 커넥터 내부 상수 사용.

### OAuth callback URL 구성 패턴

callback URL = `${NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin}/api/connections/${source_type}/callback`

각 프로바이더 콘솔(Notion, Slack, Google Cloud)의 redirect URI 화이트리스트에 위 패턴(개발: `http://localhost:3000/...`, 운영: `https://<도메인>/...`)을 등록해야 한다.

---

## 변경 이력

| 날짜 | 변경 | 작성자 |
|------|------|--------|
| 2026-05-27 | 초기 작성 (Task #1 완료 시점) | backend-dev |
| 2026-05-27 | RUIDO_API_KEY, RUIDO_API_BASE_URL 환경변수 추가 (qa-inspector 피드백 반영) | backend-dev |
| 2026-05-27 | AI SDK v6 마이그레이션 — sources 전달을 message metadata(start/finish part) 방식으로 변경 | backend-dev |
| 2026-05-27 | NEXT_PUBLIC_APP_URL + OAuth callback URL 구성 패턴 명시 (qa-inspector 검증 응답) | backend-dev |
| 2026-05-27 | POST /api/connections/ruido, POST /api/connections/[source_type]/sync 항목 번호 정리 + 에러 표 보강 (qa-inspector WARN #10) | backend-dev |
| 2026-05-27 | `messageMetadata` → `createUIMessageStream` + `writer.write` data part 발행으로 전환. `data-conversation`(transient) / `data-sources`(persistent) 프로토콜 명시. FAIL #10, #11 해소 (qa-inspector 사이클 7) | backend-dev |
| 2026-05-27 | `data_source_connections_safe` view 타입의 `config`/`created_at` nullability를 원본 테이블과 일치시키고 (`Json`, `string`) `Relationships: []` 추가 — postgrest-js v2.106의 `GenericNonUpdatableView` 시그니처 요구. 누락 시 public 스키마 전체가 `any`로 폴백되어 `.from()` 결과가 `never`로 추론, 빌드 실패. (qa-inspector 정확한 근본 진단으로 해결) | backend-dev |
