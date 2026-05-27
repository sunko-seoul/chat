# QA 검증 리포트

작성자: qa-inspector
작성일: 2026-05-27
검증 범위 (누적):
- Task #3 (Next.js 초기화) + Task #6 (로그인 페이지) — 사이클 1
- Task #2 (RLS 마이그레이션) — 사이클 2
- Task #4 (Claude RAG API) + Task #5 (소스 연결 API) — 사이클 3
- Task #8 (연결 관리 페이지) UX 정합성 + MVP 한계 검토 — 사이클 4
- Task #5 OAuth/sync + Task #8 경계면 재검증 (팀리드 요청 4포인트) — 사이클 5
- 003/004 RLS 보안 보강 마이그레이션 검증 — 사이클 6

---

## 요약

| 결과 | 항목 수 |
|------|--------|
| PASS | 34 |
| FAIL | 9 |
| WARN | 11 |
| SKIP | 3 |
| TODO (MVP 범위 외) | 3 |

---

## 1. `.env.local.example` ↔ 코드 + API 계약 환경변수 교차 검증

대조 대상:
- 정의: `/Users/sunko/Documents/ax-academy-new-chatbot/.env.local.example`
- 계약: `_workspace/02_backend_api-contracts.md:197-206`
- 실제 코드 참조: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`

### PASS — 필수 클라이언트 환경변수 매칭
- `NEXT_PUBLIC_SUPABASE_URL` ✓ (.env.local.example:1, 모든 supabase/* 파일에서 참조)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` ✓ (.env.local.example:2)

### PASS — 서버 전용 키 매칭
- `ANTHROPIC_API_KEY` ✓
- `OPENAI_API_KEY` ✓ (임베딩용)
- `NOTION_CLIENT_ID/SECRET`, `SLACK_CLIENT_ID/SECRET`, `GOOGLE_CLIENT_ID/SECRET` ✓
- `SUPABASE_SERVICE_ROLE_KEY` — `server.ts:42`에서 참조

### FAIL #1 — `SUPABASE_SERVICE_ROLE_KEY` 누락
- 근거: `src/lib/supabase/server.ts:42` — `process.env.SUPABASE_SERVICE_ROLE_KEY!` non-null assertion으로 참조
- 그러나 `.env.local.example`에 해당 변수가 정의되어 있지 않음
- 영향: 개발자가 .env.local 작성 시 누락 가능성 → service client 사용 라우트(Task #5 OAuth 콜백, document_chunks 삭제 등) 런타임 크래시
- 수정 요청 대상: **frontend-dev**
- 파일: `/Users/sunko/Documents/ax-academy-new-chatbot/.env.local.example`
- 수정: 한 줄 추가 — `SUPABASE_SERVICE_ROLE_KEY=`
- 위치: `NEXT_PUBLIC_SUPABASE_ANON_KEY=` 다음 줄 권장 (Supabase 관련 변수 그룹화)

### WARN #1 — `RUIDO_API_KEY` 비대칭
- 근거: `.env.local.example:11`에 `RUIDO_API_KEY=` 존재하나, API 계약 문서(`02_backend_api-contracts.md:204-206`)에는 명시되지 않음
- 영향: 사소함. 계약 문서에 ruido를 "API Key 기반 (Mock)"이라고 했으므로 일관성 차원에서 계약 문서에 추가 필요
- 수정 요청 대상: **backend-dev**
- 파일: `_workspace/02_backend_api-contracts.md:206`
- 수정: `OPENAI_API_KEY` 줄 아래에 `- RUIDO_API_KEY` 추가

### WARN #2 — `NEXTAUTH_SECRET` 정체불명
- 근거: `.env.local.example:12` — `NEXTAUTH_SECRET=`
- 그러나 프로젝트는 Supabase Auth 사용 (NextAuth/Auth.js 미사용). `package.json` 의존성에 `next-auth` 없음
- 코드 어디에서도 `process.env.NEXTAUTH_SECRET` 참조 없음 (확인됨)
- 영향: 데드 환경변수. 혼란 유발
- 수정 요청 대상: **frontend-dev**
- 파일: `.env.local.example:12`
- 수정: `NEXTAUTH_SECRET=` 줄 삭제

### PASS — `NEXT_PUBLIC_APP_URL`
- `.env.local.example:13` — OAuth 콜백 URL 구성용으로 Task #5에서 사용 예상. 적절.

---

## 2. `src/middleware.ts` — `/chat`, `/settings` 라우트 보호 검증

### PASS — 보호 메커니즘 동작
- 근거: `src/lib/supabase/middleware.ts:34-48`
- 동작: `supabase.auth.getUser()`로 세션 확인 → 비로그인 + 비-`/login` 경로 → `/login`으로 리다이렉트
- 효과: `/chat`, `/settings/*`, `/api/*` 모두 보호됨 (matcher 패턴이 정적 자산만 제외)

### PASS — 로그인된 사용자의 `/login` 접근 제한
- 근거: `src/lib/supabase/middleware.ts:50-55`
- 동작: 로그인된 사용자가 `/login` 접근 시 `/`로 리다이렉트 → `app/page.tsx`가 다시 `/chat`로 리다이렉트 (`src/app/page.tsx:13`)

### FAIL #2 — `/api/auth` 공개 처리 의도와 실제 라우트 부재 불일치
- 근거: `src/lib/supabase/middleware.ts:42` — `isPublicAsset = pathname.startsWith('/_next') || pathname.startsWith('/api/auth')`
- `/api/auth/*` 경로가 코드베이스에 존재하지 않음 (`src/app/api/` 하위에 `auth` 폴더 없음)
- 영향:
  - 현 시점: 무해 (해당 경로 호출 자체가 없음)
  - 잠재적 리스크: 누군가 `/api/auth/...`로 요청 시 middleware는 통과시키지만 Next.js가 404 반환 → 의도 모호
  - 또는 향후 OAuth 콜백 처리(`/api/connections/[source_type]/callback`)를 의도했다면 잘못된 경로 (실제는 `/api/connections/...`)
- 수정 요청 대상: **frontend-dev**
- 파일: `src/lib/supabase/middleware.ts:42`
- 수정 선택지 A (간단): `'/api/auth'` 부분 제거 → `const isPublicAsset = pathname.startsWith('/_next');`
- 수정 선택지 B (의도 명확화): OAuth 콜백을 공개로 두려는 의도라면 `pathname.startsWith('/api/connections/') && pathname.endsWith('/callback')` 등으로 명시. 단, 콜백은 로그인 세션이 필요하므로 보통 보호되어야 함 → 선택지 A 권장

### WARN #3 — middleware matcher 범위가 광범위
- 근거: `src/middleware.ts:15` — `/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)`
- 모든 `/api/*` 요청에서도 `supabase.auth.getUser()` 호출 — 매 API 호출마다 Supabase Auth 서버 왕복 발생 가능 (성능)
- 영향: 채팅 스트리밍 같은 빈번 호출에서 지연 누적. 단, Supabase ssr 클라이언트가 쿠키 기반으로 일정 부분 캐시하므로 치명적 아님
- 권장: 현재 단계에서는 기능 우선. 배포 후 모니터링하여 필요 시 matcher에서 `/api/chat` 제외 검토 (단, 그러면 API에서 직접 인증 확인 필수)
- 수정 요청 대상: 없음 (관찰 사항만 기록)

---

## 3. `src/lib/supabase/client.ts` / `server.ts` — 환경변수 참조 검증

### PASS — `client.ts` (브라우저용)
- 근거: `src/lib/supabase/client.ts:9-13`
- `createBrowserClient<Database>`에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` 사용 — Next.js 클라이언트 번들에 노출되어야 하므로 `NEXT_PUBLIC_` 접두사 적절
- `Database` 제네릭 타입 적용 — 타입 안전성 확보

### PASS — `server.ts` `createClient()` (요청 컨텍스트용)
- 근거: `src/lib/supabase/server.ts:9-32`
- App Router 패턴 준수: `await cookies()` (Next.js 15), `getAll`/`setAll` 핸들러 적절
- Server Component에서 `setAll` 실패 시 silent catch — middleware에서 갱신하는 의도된 패턴 (line 26-27 주석으로 명시)

### PASS — `server.ts` `createServiceClient()` (RLS 우회)
- 근거: `src/lib/supabase/server.ts:38-49`
- `SUPABASE_SERVICE_ROLE_KEY` 사용 + 쿠키 핸들러를 빈 함수로 처리 (세션 무관)
- 주석으로 "RLS를 우회하므로 서버에서만 사용" 명시 — 사전 검증 시 우려했던 토큰/document_chunks 접근 시나리오에 적합

### WARN #4 — Non-null assertion(`!`) 4곳
- 근거:
  - `client.ts:10,11`
  - `server.ts:13,14,41,42`
  - `lib/supabase/middleware.ts:13,14`
- 환경변수 누락 시 런타임 크래시. 빌드 시점에 검증되지 않음
- 영향: `.env.local` 누락 시 명확하지 않은 에러 메시지
- 권장: 별도 `lib/env.ts`에서 한 곳에서 검증 (zod 등). 현 시점 필수 아님 — 후순위
- 수정 요청 대상: 없음 (관찰 사항)

---

## 4. `src/app/login/login-form.tsx` — Supabase 인증 호출 형식 검증

### PASS — `signInWithPassword` 호출 형식
- 근거: `src/app/login/login-form.tsx:32-36`
- 시그니처: `supabase.auth.signInWithPassword({ email, password })` — Supabase JS v2.49.4 표준 시그니처와 일치
- 반환값 구조분해: `{ error: authError }` — 정확

### PASS — 클라이언트 인스턴스 생성
- 근거: `login-form.tsx:10` `import { createClient } from '@/lib/supabase/client'`
- 브라우저 클라이언트를 컴포넌트 함수 내부에서 인스턴스화 (line 32) — 적절

### PASS — 로그인 성공 후 라우팅
- 근거: `login-form.tsx:44-45`
- `router.replace(nextPath)` + `router.refresh()` — Server Component의 세션 캐시 무효화 패턴 정확
- `nextPath` 기본값 `/chat` (line 15) — 와이어프레임 의도와 일치

### PASS — UX/접근성
- `role="alert"` + `aria-live="polite"` (line 70-71)
- `autoComplete="email"`, `autoComplete="current-password"` (line 84, 99)
- `noValidate` 후 자체 검증(`canSubmit`, `minLength=8`)

### PASS — 비밀번호 표시 토글
- `data-action="ui:toggle-password-visibility"` (line 110) — 디자인 시스템 인터랙션 액션 네이밍 적용

### SKIP — 비밀번호 재설정 / 회원가입 흐름
- 근거: `login-form.tsx:126,150` — `mailto:` 링크로 관리자 문의 유도
- 와이어프레임 의도(사내 도구, 셀프 가입 없음)와 일치하는 것으로 보임
- 정상 인증 흐름 검증은 디자이너 user-flow.md 재확인 후 판정 (현재 SKIP)

---

## 5. Task #2 — RLS 마이그레이션 검증

대상: `/Users/sunko/Documents/ax-academy-new-chatbot/supabase/migrations/20260527000002_rls_policies.sql`

사전 점검에서 backend-dev에게 공유한 4가지 이슈 후속 검증:

### PASS — 사전 이슈 #1 해결: RLS 활성화
- 근거: `20260527000002_rls_policies.sql:8-11`
- `conversations`, `messages`, `data_source_connections`, `document_chunks` 4개 테이블 모두 `ENABLE ROW LEVEL SECURITY`

### PASS — 사전 이슈 #2 해결: messages JOIN RLS 패턴
- 근거: `20260527000002_rls_policies.sql:44-75`
- `EXISTS (SELECT 1 FROM conversations c WHERE c.id = messages.conversation_id AND c.user_id = auth.uid())` 패턴이 SELECT/INSERT/DELETE 모두에 정확 적용
- 권장한 그대로 반영됨

### PASS — conversations / data_source_connections 기본 격리
- conversations: `:16-39` — SELECT/INSERT/UPDATE/DELETE 4종 모두 `auth.uid() = user_id` 패턴
- data_source_connections 기본 패턴: `:80-103` — 동일
- UPDATE 정책은 `USING + WITH CHECK` 양쪽 모두 설정 — 행을 다른 user_id로 옮기는 시도까지 차단

### PASS — document_chunks 기본 격리
- 근거: `:109-125` — SELECT/INSERT/DELETE 3종 정책
- 주석(`:107`)에 "insert/delete는 서버 측 service_role에서 처리" 의도 명시
- UPDATE 정책 부재: 임베딩 재생성은 DELETE + INSERT 패턴이 일반적, 의도된 누락으로 판단

### FAIL #3 — 사전 이슈 #3 미해결: OAuth 토큰이 authenticated 역할에 노출됨
- 근거:
  - `20260527000001_initial_schema.sql:62-63` — `access_token`, `refresh_token` 평문 컬럼
  - `20260527000002_rls_policies.sql:80-84` — `dsc_select_own` 정책이 컬럼 제한 없이 SELECT 허용
- 위협: 사용자가 anon 키로 직접 `SELECT * FROM data_source_connections`를 하면 자신의 OAuth 토큰을 평문으로 받음. 브라우저 콘솔/XSS에서 토큰 탈취 시 외부 서비스(Notion/Slack/Google) 장악 가능
- 계약 격차: `02_backend_api-contracts.md:61`은 "토큰은 API 응답에서 절대 노출하지 않음"이라 명시되어 있으나, RLS는 클라이언트의 직접 SELECT를 허용
- 수정 요청 대상: **backend-dev**
- 파일: `/Users/sunko/Documents/ax-academy-new-chatbot/supabase/migrations/` (후속 마이그레이션 추가)
- 권장 옵션 C (가장 깔끔):
  - `dsc_select_own` 정책 제거
  - `GET /api/connections`는 서버 라우트가 service role 또는 컬럼 선택으로 응답 (이미 계약상 토큰 제외 명시되어 있음)
  - INSERT/UPDATE/DELETE도 OAuth 콜백/해제가 서버 사이드에서만 일어난다면 추가 정책도 모두 service role 경로로 단일화 가능

### FAIL #4 — 사전 이슈 #4 부분 해결: match_documents RPC 명시적 보안 미강화
- 근거:
  - `20260527000001_initial_schema.sql:98-135` — `SECURITY INVOKER` + `match_user_id` 파라미터를 WHERE 절에서 그대로 사용 (`:128`)
  - `20260527000002_rls_policies.sql` — 후속 RPC 변경 없음
- 평가: `SECURITY INVOKER` + `document_chunks` SELECT RLS 조합으로 다른 사용자 행 노출은 **실질적으로 차단**됨
- 그러나 `match_user_id` 파라미터가 의미상 중복이며, RPC가 `SECURITY DEFINER`로 변경되면 즉시 취약점 — 명시적 강제 권장
- 수정 요청 대상: **backend-dev** (우선순위: 중간)
- 권장: 후속 마이그레이션에서 `match_documents` 재정의 — `match_user_id` 파라미터 제거하고 함수 본문에서 `auth.uid()` 직접 사용. Task #4 `/api/chat`의 RPC 호출부도 인자 1개 줄여 동시 수정 필요.

---

## 6. Task #4 — `/api/chat` (Claude RAG) 검증

대상: `src/app/api/chat/route.ts`, `src/lib/rag/{search,embedding}.ts`, `src/lib/connectors/realtime.ts`

### PASS — Vercel AI SDK 패턴
- `streamText`, `convertToModelMessages`, `toUIMessageStreamResponse` 사용 (`route.ts:153, 156, 182`)
- `messageMetadata`로 `conversation_id`와 `sources` 전달 (`route.ts:182-187`) — 계약 문서 `02_backend_api-contracts.md:85` 충족

### PASS — RAG 흐름
- pgvector 검색(`searchUserDocuments` → `match_documents` RPC) → `chunksToContext`로 LLM 컨텍스트 + sources 분리(`search.ts:56-84`) → system prompt 주입(`route.ts:155`) — 정확
- 실시간 소스(Google Calendar/뤼이도) 별도 트랙(`realtime.ts`)으로 추가 컨텍스트 합성

### PASS — RLS 준수 메시지 저장
- user 메시지(`route.ts:98-103`)와 assistant 메시지(`route.ts:168-174`) 모두 `conversation_id`를 통해 RLS 정책 통과
- 대화 소유권 명시 확인(`route.ts:84-94`)으로 404 분기 추가

### FAIL #5 — 모델 ID `claude-sonnet-4.6` 표기 오류 (점/하이픈)
- 근거: `src/app/api/chat/route.ts:154` — `model: 'anthropic/claude-sonnet-4.6'`
- 환경 정보의 정식 모델 ID는 `claude-sonnet-4-6` (하이픈 형식)
- 영향: AI Gateway에서 모델 lookup 실패 시 채팅 호출 런타임 실패. AI Gateway가 양쪽 다 받아주는지는 미확인 — 정식 표기로 통일 안전
- 수정 요청 대상: **backend-dev**
- 파일: `src/app/api/chat/route.ts:154`
- 수정: `model: 'anthropic/claude-sonnet-4-6'`

### FAIL #6 — 메시지 INSERT 결과 검사 누락
- 근거: `src/app/api/chat/route.ts:98-103` (user 메시지), `:168-178` (onFinish assistant 메시지)
- `.insert(...)`의 반환값을 받지 않고 에러를 무시 — 실패 시 silent fail
- 영향: DB 장애나 일시적 RLS 차단 시 사용자에겐 정상 응답으로 보이지만 메시지가 누락됨. 채팅 히스토리 무결성 손상
- 수정 요청 대상: **backend-dev**
- 수정:
  - user 메시지: `.insert(...)` 반환의 error 체크, 실패 시 500 반환 (스트림 시작 전이라 가능)
  - assistant 메시지: `onFinish`에서 최소 `console.error` 로깅 + Sentry/observability 권장

### WARN #5 — `match_documents` RPC 호출이 여전히 `match_user_id` 인자 사용
- 근거: `src/lib/rag/search.ts:30-36`
- FAIL #4(RPC 보안 강화) 미수정 상태와 동기. RPC 재정의 시 본 호출도 동시 수정 필요
- 수정 요청 대상: **backend-dev** (FAIL #4와 함께 처리)

### WARN #6 — AI SDK v4 사용 중 Task #10 v6 마이그레이션 진행
- 근거: `package.json:15-16` (`ai ^4.3.15`), Task #10 in_progress
- `streamText`, `convertToModelMessages`, `toUIMessageStreamResponse`, `messageMetadata` 등 본 검증 항목이 v6에서 시그니처 변경 가능
- 권장: Task #10 완료 후 본 사이클 재검증

### SKIP — 히스토리 슬라이싱 동시성
- 근거: `src/app/api/chat/route.ts:140-150` — INSERT 직후 SELECT로 최근 10개 가져온 뒤 `slice(0,-1)`로 방금 저장한 user 메시지 제외
- FAIL #6 수정 시 자연 해결 — SKIP

---

## 7. Task #5 — `/api/connections/*` 검증

대상: `route.ts`, `[source_type]/{route,oauth/route,callback/route,sync/route}.ts`, `ruido/route.ts`, `src/lib/connectors/*`

### PASS — OAuth 플로우 완성도
- oauth → 외부 인증 → callback → state 검증(`callback/route.ts:114-131`) → 토큰 교환 → service role upsert → success 리다이렉트
- 3개 provider(Notion Basic auth, Slack form-encoded, Google form-encoded) 각 사양 정확

### PASS — CSRF 보호
- state 쿠키: httpOnly + sameSite=lax + 10분 만료 (`oauth/route.ts:100-106`)
- state 형식 `${user.id}:${nonce}` + callback에서 user.id 검증(`callback/route.ts:128-131`)

### PASS — 토큰 저장 패턴 (사전 FAIL #3 자연 해소 경로)
- OAuth callback (`callback/route.ts:158`), ruido (`ruido/route.ts:37`), sync (`sync/route.ts:48`), realtime context fetch (`realtime.ts:36`) 모두 `createServiceClient()`로 토큰 컬럼 접근
- `GET /api/connections`는 `.select('source_type, synced_at')`로 컬럼 제한(`route.ts:24`) — 응답에 토큰 미노출
- 결론: FAIL #3 권장 옵션 C(dsc_select_own 정책 제거)를 적용해도 모든 라우트가 정상 동작 — 즉시 적용 가능

### PASS — DELETE 토큰+chunks 모두 삭제
- 근거: `[source_type]/route.ts:42-61` — connection 행 삭제 + document_chunks `eq('user_id').eq('source_type')` 삭제
- 요구사항 충족

### FAIL #7 — `secure: true` 쿠키가 localhost 개발에서 작동 안 함
- 근거: `src/app/api/connections/[source_type]/oauth/route.ts:102` — `secure: true` 고정
- 영향: `http://localhost:3000`에서 브라우저가 secure 쿠키를 세팅하지 않음 → callback에서 cookieState=undefined → state 검증 실패(`callback/route.ts:114`) → 로컬 개발 시 OAuth 항상 실패
- 수정 요청 대상: **backend-dev**
- 파일: `src/app/api/connections/[source_type]/oauth/route.ts:102`
- 수정: `secure: process.env.NODE_ENV === 'production'` 또는 `secure: req.nextUrl.protocol === 'https:'`

### WARN #7 — Slack OAuth scope에 bot scope 미지정
- 근거: `oauth/route.ts:68-71` — `user_scope`만 지정
- 평가: callback의 fallback(`callback/route.ts:152-155`)이 `authed_user.access_token`을 사용하도록 처리해 user token으로 정상 동작. MVP 충분
- 운영 시 bot scope 명시 검토 권장

### WARN #8 — OAuth redirect_uri의 `NEXT_PUBLIC_APP_URL` fallback 동작
- 근거: `oauth/route.ts:13-16` — `NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin`
- 배포 환경에서 환경변수 누락 시 reverse-proxy 뒤 잘못된 origin이 OAuth 콘솔 화이트리스트와 불일치
- 권장: 배포 체크리스트에 `NEXT_PUBLIC_APP_URL` 필수 명시

### WARN #9 — middleware가 OAuth 콜백 차단 시나리오
- 근거 결합: `src/lib/supabase/middleware.ts:44-48` + `callback/route.ts:118-125`
- 외부 OAuth provider에서 돌아올 때 SameSite=Lax 세션 쿠키가 일부 브라우저/상황에서 누락 → middleware에서 `/login`으로 redirect → 콜백 코드 도달 불가
- 단, 현 보호 설정이 보안상 올바름 (콜백 처리에 세션 쿠키 필요)
- 권장: 운영 환경에서 OAuth 실패 모니터링하고 발생 시 별도 대응. 콜백 경로를 공개로 풀지 말 것.

### SKIP — Task #5 sync 라우트의 notion/slack 실제 인덱싱 TODO
- 근거: `sync/route.ts:63-64` 주석
- MVP 합의 사항 (후속 PR). 단, 이 상태에서 RAG document_chunks가 비어 있으므로 채팅 응답은 실시간 소스(Calendar/뤼이도)만 활용

---

## 8. API 계약 ↔ 실제 엔드포인트 교차 검증

### PASS — 계약 명시 엔드포인트 모두 구현
- POST /api/chat, GET /api/conversations, GET /api/conversations/[id]/messages, DELETE /api/conversations/[id], GET /api/connections, DELETE /api/connections/[source_type], GET /api/connections/[source_type]/oauth, GET /api/connections/[source_type]/callback — 8개 모두 존재 및 메서드 일치

### WARN #10 — 계약 문서에 미명시된 엔드포인트 2개 존재
- `POST /api/connections/ruido` — `{ api_key }` → `201 { connected: true }` (`ruido/route.ts`)
- `POST /api/connections/[source_type]/sync` → `200 { source_type, synced_at }` (`sync/route.ts`)
- 수정 요청 대상: **backend-dev**
- 파일: `_workspace/02_backend_api-contracts.md`
- 수정: 두 엔드포인트 명세 추가

---

## 9. `database.ts` ↔ 마이그레이션 + RPC 교차 검증

### PASS — Database 타입이 마이그레이션과 일치
- 4개 테이블 Row/Insert/Update 시그니처 — 마이그레이션 컬럼 일치
- `MessageSource[]`, `SourceType` 유니온 — DB CHECK 제약 4종과 일치(`'notion' | 'slack' | 'google_calendar' | 'ruido'`)
- `match_documents` Functions 시그니처 — RPC SQL과 일치 (`number[]`, `Json`, `similarity` 등)

---

## MVP 범위 외 / 후속 작업 (FAIL 아님)

backend-dev가 공유한, 의도된 MVP 한계 항목. 본 리포트에서 차단 사유 아님.

### TODO #1 — Notion/Slack 임베딩 인덱싱 미구현
- 근거: `src/app/api/connections/[source_type]/sync/route.ts:63-64` — TODO 주석. 현재는 `synced_at`만 갱신
- 영향: `document_chunks` 테이블이 비어 있으므로 RAG 검색은 항상 빈 결과. 채팅 응답이 "관련 데이터를 찾지 못했습니다" 빈도 ↑ (실시간 소스인 Calendar/뤼이도는 정상 동작)
- 후속 PR에서 fetch + chunk + `createEmbedding` + upsert into `document_chunks`로 구현

### TODO #2 — Google OAuth refresh token 갱신 흐름 없음
- 근거: `src/lib/connectors/google-calendar.ts:1-5` 주석, callback에서 `refresh_token` 저장은 하나 갱신 로직 부재(`google-calendar.ts:33-40`)
- 영향: access_token 만료(통상 1시간) 시 `fetchGoogleCalendarEvents` → 401 → throw → 채팅 응답에서 calendar 컨텍스트 누락 + 로그에 에러. 사용자는 재연결로 우회 필요
- 권장 후속: 401 발생 시 `refresh_token`으로 `https://oauth2.googleapis.com/token` 재호출 + DB 토큰 갱신

### TODO #3 — 뤼이도 커넥터 Mock 데이터
- 근거: `src/lib/connectors/ruido.ts:19-43` — 토큰 존재 시 샘플 task 2개 반환
- 영향: 실제 뤼이도 워크스페이스 데이터 검색 불가. UI 흐름과 컨텍스트 주입 패턴 검증용 placeholder
- 후속 PR에서 실제 API endpoint 연동

---

## 10. UX — 동기화 버튼 정합성 (MVP 한계 노출 여부)

대상: `src/components/connections/ConnectionsList.tsx`, `src/components/connections/ConnectionCard.tsx`

### PASS — 토스트 / 인라인 에러 / 확인 다이얼로그
- OAuth 콜백 결과 toast(`ConnectionsList.tsx:23-42`) — 5초 자동 dismiss, `role="status"` + `aria-live="polite"`
- 동기화 실패 인라인 에러(`ConnectionCard.tsx:82, 144-152`) — `role="alert"` + AlertTriangle 아이콘
- 연결 해제 확인 다이얼로그(`ConnectionCard.tsx:218-251`) — `role="dialog"` + `aria-modal="true"` + labelledby/describedby

### PASS — Google Calendar / 뤼이도 sync 의미 정합
- 두 소스는 실시간 조회 방식이므로 sync 버튼이 `synced_at` 메타데이터만 갱신해도 의미상 부합

### FAIL #8 — Notion/Slack 동기화 UX가 MVP 한계를 노출하지 않음
- 근거:
  - `ConnectionCard.tsx:162-173` — 4종 소스 모두 동일한 "동기화" 버튼 + 동일한 성공 표시
  - `sync/route.ts:63-69` — TODO #1로 인해 notion/slack은 `synced_at`만 갱신, 실제 인덱싱 없음
  - 결과: 사용자가 "동기화 완료"(`마지막 동기화 방금 전`) 신호를 받고 채팅에서 질문 → 빈 결과 → 혼란
- 영향: 사용자 신뢰 손상 가능. MVP 한계가 UI에 드러나지 않음
- 수정 요청 대상: **frontend-dev** (작은 UX 보완 — backend 협조 없이 가능)
- 권장 수정 (옵션 A):
  - 파일: `src/components/connections/ConnectionCard.tsx`
  - notion/slack 카드에 베타 안내 텍스트 추가. 예:
    `{(source_type === 'notion' || source_type === 'slack') && connected && (<p className="mt-2 text-xs text-muted-foreground">현재는 연결 상태만 저장됩니다. 페이지/메시지 인덱싱은 곧 지원 예정입니다.</p>)}`

### PASS — 연결 시작/해제 흐름
- 연결: `window.location.assign('/api/connections/${source_type}/oauth')` — 302 외부 OAuth로 정확히 위임 (`ConnectionCard.tsx:69`)
- 해제: `DELETE /api/connections/${source_type}` 호출, 204 처리 (`ConnectionCard.tsx:92-95`)
- `router.refresh()`로 SSR 페이지 데이터 재페치 (`ConnectionsList.tsx:47`)

### 관찰사항 — `/settings/connections` page.tsx가 GET /api/connections를 거치지 않음
- 근거: `src/app/settings/connections/page.tsx:26-29` — 서버 컴포넌트에서 직접 `supabase.from('data_source_connections').select('source_type, synced_at')`
- 동일한 응답이라 결과는 일치하나, API 계약을 통하지 않음
- 의도: SSR 시 추가 네트워크 홉 제거(성능 최적화)로 해석. API 계약은 클라이언트 상호작용용으로 유지
- 차단 사유 아님 — 의도된 패턴으로 판단

---

## 다음 단계

1. **즉시 조치 필요** (frontend-dev):
   - FAIL #1: `.env.local.example`에 `SUPABASE_SERVICE_ROLE_KEY=` 추가
   - FAIL #2: `src/lib/supabase/middleware.ts:42`에서 `/api/auth` 제거
   - FAIL #8: `ConnectionCard.tsx`의 notion/slack에 한해 베타 안내 텍스트 추가 (MVP 한계 노출)
   - WARN #2: `.env.local.example:12`에서 `NEXTAUTH_SECRET=` 삭제

2. **즉시 조치 필요** (backend-dev):
   - FAIL #3: `data_source_connections`의 `dsc_select_own` 정책 제거 — 모든 라우트가 service role 사용 중이므로 안전하게 제거 가능
   - FAIL #4: `match_documents` RPC 재정의 — `match_user_id` 제거, `auth.uid()` 사용 + `src/lib/rag/search.ts:30-36` 호출부 동기 수정
   - FAIL #5: `src/app/api/chat/route.ts:154` 모델 ID `claude-sonnet-4.6` → `claude-sonnet-4-6`
   - FAIL #6: `src/app/api/chat/route.ts:98-103, 168-178` 메시지 INSERT 결과 에러 처리 추가
   - FAIL #7: `src/app/api/connections/[source_type]/oauth/route.ts:102` 쿠키 `secure` 동적 설정
   - WARN #1: `02_backend_api-contracts.md`에 `RUIDO_API_KEY` 추가
   - WARN #10: `02_backend_api-contracts.md`에 `POST /api/connections/ruido`, `POST /api/connections/[source_type]/sync` 명세 추가

3. **TODO (MVP 범위 외 — 차단 아님)**:
   - TODO #1: Notion/Slack 임베딩 인덱싱 (`sync/route.ts:63-64`)
   - TODO #2: Google OAuth refresh token 갱신 흐름 (`google-calendar.ts`)
   - TODO #3: 뤼이도 실제 API 연동 (`ruido.ts:19-43`)

4. **다음 incremental QA 트리거**:
   - Task #10 (AI SDK v4→v6 마이그레이션 완료 상태) → `/api/chat` 재검증 필수 (signature 변경 가능성)
   - Task #7 채팅 인터페이스 — `useChat` ↔ `/api/chat` `messageMetadata` 수신 패턴 교차 검증
   - 전체 빌드 검증 (`npm run build`)

3. **다음 incremental QA 트리거**:
   - Task #7 `/chat` 페이지 — `useChat`의 `api`, body, message parts 처리 ↔ `/api/chat` `messageMetadata` 수신 패턴 교차 검증
   - Task #8 `/settings/connections` — `GET /api/connections` 응답 ↔ 컴포넌트 prop 교차 검증, OAuth 시작 링크가 `/api/connections/[type]/oauth`로 정확히 연결되는지
   - Task #10 AI SDK v4→v6 완료 후 `/api/chat` 재검증
   - 전체 빌드 검증 (`npm run build`)

---

## 11. 사이클 5 — 팀리드 요청 4포인트 (Task #5 OAuth/sync + Task #8 경계면 재검증)

### PASS — 검증 포인트 1: OAuth route 302 redirect to provider URL
- 근거: `src/app/api/connections/[source_type]/oauth/route.ts:99` `NextResponse.redirect(authUrl)` — Next.js 기본 302
- Notion/Slack/Google 각 provider URL 빌더 정확 (line 56-87), state 쿠키 적절 (line 100-106)
- 뤼이도 분기는 OAuth가 아닌 `/settings/connections?source=ruido&mode=api_key`로 redirect (line 92-94)

### PASS — 검증 포인트 2: Callback 후 success/error redirect 흐름
- 근거: `callback/route.ts:102-103` — `${origin}/settings/connections?source=${source_type}&status=success|error`
- 토큰 저장(service_role, line 159-173) 후 success redirect + state 쿠키 삭제 (line 181-183)
- 실패 분기 4종 모두 failUrl: 잘못된 source_type / state 불일치 / user.id 검증 실패 / token exchange 예외
- ConnectionsList `useEffect`(`ConnectionsList.tsx:23-42`)가 쿼리 파라미터를 정확히 캡처하여 toast 발화 후 URL 정리

### PASS — 검증 포인트 3: DELETE 토큰+chunks 동시 삭제
- 근거: `[source_type]/route.ts:42-61`
- `data_source_connections` DELETE (line 43-47) — 토큰 폐기
- `document_chunks` DELETE (line 57-61) — `user_id + source_type` 필터로 인덱싱 청크 제거
- 204 응답 (line 63) ↔ ConnectionCard `res.status !== 204` 분기(line 95) 일치

### PASS — 검증 포인트 4: `window.location.assign` 적합성
- 근거: `ConnectionCard.tsx:69` `window.location.assign('/api/connections/${source_type}/oauth')`
- 적합한 이유: OAuth route가 302 외부 redirect (Notion/Slack/Google authorize URL) 반환. `fetch()`는 CORS + 외부 redirect 자동 추적 시 쿠키 누락 위험. `window.location.assign`은 브라우저 navigation 컨텍스트에서 302 → 외부 도메인 → callback 흐름을 자연스럽게 처리
- state 쿠키 설정도 정상 저장
- 중복 클릭 방지: `disabled={busy !== null}` (line 191)

### WARN #11 — 뤼이도 `mode=api_key` 쿼리 미사용 (신규)
- 근거: `oauth/route.ts:93` 뤼이도 분기에서 `?source=ruido&mode=api_key`로 redirect하지만, `ConnectionsList.tsx:23-42`의 useEffect는 `status` 키만 검사 — API Key 입력 UI 트리거 부재
- 영향: 사용자가 뤼이도 "연결" 클릭 → URL 변경되지만 화면 변화 없음. UX 데드엔드
- 수정 요청 대상: **frontend-dev**
- 파일: `src/components/connections/ConnectionsList.tsx` 또는 `ConnectionCard.tsx`
- 권장 옵션 B (더 깔끔): `ConnectionCard.startConnect` 함수를 분기 처리 — `source_type === 'ruido'`일 때 `window.location.assign` 대신 인라인 API Key 입력 모달 표시 후 `POST /api/connections/ruido` 호출. 옵션 A는 useEffect에서 `mode=api_key` 감지 시 ruido 카드 입력 모달 자동 오픈

### WARN #12 — useEffect 빈 의존성 배열 (신규, 무해)
- 근거: `ConnectionsList.tsx:42` 빈 배열 + `react-hooks/exhaustive-deps` 비활성화
- 분석: OAuth 콜백은 외부 redirect로 인해 페이지 풀로드 → 컴포넌트 재마운트 → effect 재실행되므로 실질적으로 안전
- 수정 요청 대상: 없음 (관찰 사항)

### 경계면 정합성 매트릭스 (Task #5 ↔ Task #8)

| 경계면 | 생산자 | 소비자 | 결과 |
|---|---|---|---|
| `ConnectionStatus` 타입 | `database.ts` SourceType + `chat-types.ts:55-59` | `ConnectionCard` (line 54-57), `ConnectionsList` (line 10-12) | PASS |
| `POST /sync` 응답 body | `sync/route.ts:71` `{source_type, synced_at}` | `ConnectionCard.sync()` (line 72-86) — body 미사용, `router.refresh()`로 SSR 재페치 | PASS |
| `DELETE` 204 No Content | `[source_type]/route.ts:63` | `ConnectionCard.disconnect` `res.status === 204` 분기 (line 95) | PASS |
| `?source=&status=` 쿼리 키 | `callback/route.ts:102-103` | `ConnectionsList.tsx:24-25` | PASS |
| `?mode=api_key` 쿼리 키 | `oauth/route.ts:93` | 소비처 없음 | **WARN #11** |

---

## 12. Task #9 최종 통합 QA — 트리거 조건 점검 (2026-05-27)

Task #10 (AI SDK v6 마이그레이션)이 completed로 전환되어 Task #9 최종 통합 QA 진입 가능 상태입니다.

### 미해결 차단 이슈 (Task #9 진입 전 처리 필요)

backend-dev 측 미해결 FAIL 재확인:
- **FAIL #3** — `rls_policies.sql:80-84` `dsc_select_own` 정책 그대로 (토큰 노출 위험)
- **FAIL #5** — `src/app/api/chat/route.ts:167` `'anthropic/claude-sonnet-4.6'` 점 형식 유지 → 하이픈 형식 필요
- **FAIL #6** — 메시지 INSERT 결과 에러 처리 (재확인 필요, Task #10 마이그레이션 영향 가능)
- **FAIL #7** — `oauth/route.ts:102` `secure: true` 고정 — 로컬 OAuth 차단

frontend-dev 측 미해결 FAIL 재확인:
- **FAIL #1** — `.env.local.example`에 `SUPABASE_SERVICE_ROLE_KEY=` 추가 (재확인 필요)
- **FAIL #2** — `middleware.ts:42` `/api/auth` 데드 경로
- **FAIL #8** — Notion/Slack sync UX MVP 한계 표시

### Task #9 진행 계획

1. AI SDK v6 마이그레이션 결과로 `/api/chat` 코드 재검증 (`streamText`, `convertToModelMessages`, `toUIMessageStreamResponse`, `messageMetadata` 시그니처 확인) 
2. 채팅 페이지 `useChat` ↔ `/api/chat` 경계면 재검증 (v6 변경점)
3. 미해결 FAIL 8건 재점검 — backend-dev / frontend-dev에 수정 요청
4. `npm run build` 전체 빌드 검증
5. 종합 사이트맵 / API 계약 / 환경변수 최종 점검

---

## 13. 사이클 6 — 003/004 RLS 보안 보강 마이그레이션 검증 (2026-05-27)

대상 파일:
- `/Users/sunko/Documents/ax-academy-new-chatbot/supabase/migrations/20260527000003_security_hardening.sql`
- `/Users/sunko/Documents/ax-academy-new-chatbot/supabase/migrations/20260527000004_match_documents_signature.sql`

### PASS — FAIL #4 완전 해결 (match_documents RPC)
- 근거: `20260527000004_match_documents_signature.sql:14-68`
- 003에서 `match_user_id` 필수 파라미터 + `auth.uid() = match_user_id` 가드 추가 → 004에서 시그니처 자체에서 `match_user_id` 제거하고 `override_user_id`(optional)로 분리
- 동작:
  - authenticated 호출 → 항상 `auth.uid()`로 강제 (override_user_id 무시) — 클라이언트가 임의 user_id 우회 불가능
  - service_role 호출 → `override_user_id` 사용 가능
  - 둘 다 NULL → `22023` 예외
- `SECURITY INVOKER + SET search_path = public` 그대로 유지 — 좋음
- 호출부 일치 확인: `src/lib/rag/search.ts:30-36`이 새 시그니처(`match_user_id` 없음, optional `override_user_id` 미사용)와 일치 → `/api/chat`의 RAG 검색 정상 동작
- 003의 구버전 함수는 `DROP FUNCTION IF EXISTS public.match_documents(vector(1536), uuid, int, float, text[])`로 명시 제거 — clean

### PASS — FAIL #3 토큰 노출 차단 메커니즘 자체는 정확
- 근거: `20260527000003_security_hardening.sql:67-99`
- 접근:
  - 안전 view `data_source_connections_safe` (security_invoker=true) 생성 — 토큰 컬럼 미포함, `has_token` boolean만 노출
  - 원본 테이블 `REVOKE SELECT FROM authenticated` 후 토큰 제외 컬럼만 `GRANT SELECT (id, user_id, source_type, config, synced_at, created_at)` — column-level grant
  - INSERT/UPDATE/DELETE는 기존 RLS 정책으로 본인 행만 가능
  - service_role은 `GRANT ALL` — 토큰 컬럼 포함 전체 접근
- 메커니즘 자체: PostgreSQL column-level privilege는 RLS와 직교하여 정상 작동

### FAIL #9 (신규 사이클 6) — authenticated 호출 3곳이 원본 테이블을 직접 SELECT 중 (003 미완성)
- **근거 (생산자, 003 마이그레이션)**: `20260527000003_security_hardening.sql:80, 84-86` — `data_source_connections_safe` view 생성 + 원본 테이블 SELECT 권한 회수
- **근거 (소비자, authenticated 컨텍스트 호출부 3곳)**:
  - `src/app/api/connections/route.ts:23` — `supabase.from('data_source_connections').select('source_type, synced_at')` — `GET /api/connections` 핸들러, **사용자 세션 클라이언트**
  - `src/app/settings/connections/page.tsx:27` — `supabase.from('data_source_connections').select('source_type, synced_at')` — SSR 페이지, **사용자 세션 클라이언트**
  - `src/app/chat/page.tsx:67-69` — `supabase.from('data_source_connections').select('source_type, synced_at')` — SSR 페이지, **사용자 세션 클라이언트**
- **영향**:
  - 컬럼 수준 GRANT는 `source_type, synced_at` 모두 허용 컬럼 안에 포함되어 있어 **PostgreSQL 권한 체크는 통과**할 가능성이 있음 (REVOKE SELECT 후 컬럼별 GRANT가 정확히 적용된 경우)
  - **그러나 003:84의 `REVOKE SELECT ON public.data_source_connections FROM authenticated`는 테이블 전체 SELECT 권한을 회수**한 뒤 `GRANT SELECT (col1, col2, ...) TO authenticated`가 컬럼별로 다시 부여하는 패턴. 일부 PostgreSQL 버전/구성에서는 column-level grant만으로 `SELECT col1, col2 FROM table` 쿼리가 정상 동작하지만, Supabase JS 클라이언트가 PostgREST 경유로 호출 시 PostgREST가 테이블 권한도 함께 확인할 수 있음 — 검증 필요
  - **확실한 차단 시나리오**: 누군가 anon/authenticated 키로 `SELECT *` 또는 `access_token` 컬럼 직접 SELECT 시 명시적 차단 — 의도된 보안
  - **잠재적 회귀**: PostgREST 권한 모델 + Supabase JS 클라이언트의 응답 처리에서 누락되는 컬럼 발생 시 호출부가 `synced_at` 등을 정상 못 받을 가능성. **실제 런타임 검증 필요**
- **추가 정합성 문제 — 의도와 코드 분리**:
  - 003 마이그레이션의 주석(`:62`)은 "frontend는 토큰을 뺀 안전한 view만 조회"라고 명시 — 의도된 사용 패턴은 `data_source_connections_safe` view
  - 그러나 코드의 3개 authenticated 호출부는 모두 원본 테이블 `data_source_connections`를 SELECT — **마이그레이션 의도와 코드가 분리되어 있음**
- **수정 요청 대상**: **backend-dev** 또는 **frontend-dev** (영역 판단 필요)
- **수정 방안 (옵션 A — 의도대로 view 전환, 권장)**:
  - 파일 1: `src/app/api/connections/route.ts:23`
    - 변경: `.from('data_source_connections')` → `.from('data_source_connections_safe')`
  - 파일 2: `src/app/settings/connections/page.tsx:27`
    - 변경: `.from('data_source_connections')` → `.from('data_source_connections_safe')`
  - 파일 3: `src/app/chat/page.tsx:67-68`
    - 변경: `.from('data_source_connections')` → `.from('data_source_connections_safe')`
  - 파일 4: `src/types/database.ts`
    - 추가: `data_source_connections_safe: { Row: { id, user_id, source_type, config, synced_at, created_at, has_token } }` (Views 섹션 또는 Tables 섹션)
- **수정 방안 (옵션 B — 003의 column-level GRANT 유지하고 코드는 그대로)**:
  - PostgreSQL/PostgREST의 column-level grant가 Supabase JS의 `.select('source_type, synced_at')` 호출을 정상 처리한다는 실증이 있어야 함. 의도-코드 분리 상태 지속.
  - 003 마이그레이션 주석을 수정해 "원본 테이블에서 토큰 제외 컬럼만 SELECT 허용" 표현으로 일치시킴 (단, view 자체는 다른 곳에서 안 쓰면 미사용 자산)
- **권장: 옵션 A** — 마이그레이션 작성자의 명시적 의도 + 향후 토큰 컬럼 추가 시 자동 차단

### PASS — service_role 경로 영향 없음
- 호출부 확인:
  - `src/app/api/connections/[source_type]/callback/route.ts:159` — `admin.from('data_source_connections').upsert(...)` (service_role) — 정상
  - `src/app/api/connections/[source_type]/sync/route.ts:50, 67` — `admin.from('data_source_connections').select('id, access_token')` / `.update({ synced_at })` (service_role) — 정상
  - `src/app/api/connections/ruido/route.ts:38` — `admin.from('data_source_connections').upsert(...)` (service_role) — 정상
  - `src/lib/connectors/realtime.ts:35-39` — `admin.from('data_source_connections').select('source_type, access_token, refresh_token, config')` (service_role) — 정상, 토큰 컬럼 사용 의도
  - `src/app/api/connections/[source_type]/route.ts:44` — `supabase.from('data_source_connections').delete()` — **DELETE는 authenticated GRANT 유지(003:89), RLS 정책 본인 행만 가능 — 정상**
- service_role은 003:92 `GRANT ALL`로 전체 접근 가능 — 모두 동작

### WARN #13 — `data_source_connections_safe` view가 `database.ts` 타입에 미정의
- 근거: `src/types/database.ts:26-162` — Database.public.Tables에 `data_source_connections_safe` 없음, Views 섹션 자체가 없음
- 영향: 옵션 A 적용 시 `.from('data_source_connections_safe')` 호출이 타입 에러
- 수정 요청 대상: **backend-dev** (옵션 A 적용 시 동반)
- 수정: Database 인터페이스에 Views 섹션 추가
  ```ts
  Views: {
    data_source_connections_safe: {
      Row: {
        id: string;
        user_id: string;
        source_type: SourceType;
        config: Json;
        synced_at: string | null;
        created_at: string;
        has_token: boolean;
      };
    };
  };
  ```

### WARN #14 — RLS 정책 `dsc_select_own`은 여전히 존재 (002 마이그레이션)
- 근거: `20260527000002_rls_policies.sql:80-84` — `dsc_select_own` 정책 그대로
- 분석: 003에서 SELECT 권한을 column-level로 제한했으므로 SELECT 정책 자체는 무해 (권한이 없는 사용자는 정책 무관 차단). 003의 column GRANT가 정책의 row 필터링과 결합되어 "본인 행 + 토큰 외 컬럼"으로 정상 작동
- 영향: 없음 (정책-권한 직교성). 정리 차원에서 dsc_select_own 정책을 `data_source_connections_safe` view로 옮기는 것이 더 깔끔하나 필수 아님
- 수정 요청 대상: 없음 (관찰 사항)

### 사이클 6 종합 판정

| FAIL ID | 사이클 6 판정 | 비고 |
|---|---|---|
| FAIL #3 (토큰 노출) | **부분 해결** — 마이그레이션 의도는 정확하나 코드가 view를 사용하지 않음 → FAIL #9 신규 발생 |
| FAIL #4 (match_documents RPC) | **완전 해결** ✓ |

**Task #9 최종 QA 진입 차단 이슈 (업데이트):**
- 신규: FAIL #9 — 안전 view 미사용 (옵션 A 적용 권장)
- 기존 미해결: FAIL #1, #2, #5, #6, #7, #8, WARN #11
- FAIL #3 → 옵션 A 적용 시 자동으로 완전 해결

---

## 후순위 / 성능 개선 권장 (별도 트랙)

- **middleware matcher 광범위로 인한 매 API 호출 시 `supabase.auth.getUser()` 호출**
  - 근거: `src/middleware.ts:15`, `src/lib/supabase/middleware.ts:34-36`
  - 영향: 채팅 스트리밍 같은 빈번 호출에서 지연 누적 가능
  - 권장: 배포 후 모니터링하여 필요 시 `/api/chat`을 matcher에서 제외. 현 단계에서는 차단 사유 아님.
- `lib/env.ts`로 환경변수 일괄 검증 (zod) — 후순위 관찰 사항
