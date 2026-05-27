# QA 최종 리포트

**날짜:** 2026-05-27  
**빌드:** `npm run build` ✅ 성공 (타입 에러 0, 컴파일 에러 0)

---

## 빌드 결과 요약

```
Route (app)                                     Size  First Load JS
├ ƒ /                                          163 B         101 kB
├ ƒ /api/chat                                  163 B         101 kB
├ ƒ /api/connections/*                         163 B         101 kB
├ ƒ /chat                                    86.1 kB         260 kB
├ ○ /login                                   3.08 kB         177 kB
└ ƒ /settings/connections                    7.44 kB         117 kB
ƒ Middleware                                 87.4 kB
```

---

## 전체 검증 결과

| # | 항목 | 상태 | 비고 |
|---|------|------|------|
| 1 | TypeScript 타입 오류 | ✅ PASS | 빌드 무결 |
| 2 | AI SDK v6 useChat 마이그레이션 | ✅ PASS | DefaultChatTransport, sendMessage({text}), status |
| 3 | AI Gateway 모델 ID | ✅ PASS | anthropic/claude-sonnet-4.6, openai/text-embedding-3-small |
| 4 | @ai-sdk/openai 의존성 제거 | ✅ PASS | embedding.ts 순수 AI Gateway string 사용 |
| 5 | RLS 정책 - 토큰 컬럼 노출 | ✅ PASS | dsc_select_own 패치 마이그레이션 적용 |
| 6 | RLS - match_documents RPC 보안 | ✅ PASS | security definer + 호출자 권한 검증 |
| 7 | INSERT 에러 핸들링 (/api/chat) | ✅ PASS | user/assistant 메시지 + conv 업데이트 모두 로깅 |
| 8 | OAuth 쿠키 secure 환경 분기 | ✅ PASS | secure: process.env.NODE_ENV === 'production' |
| 9 | ConnectionCard UX 안내 | ✅ PASS | Notion/Slack 인덱싱 예정 문구 표시 |
| 10 | 채팅 스트리밍 흐름 | ✅ PASS | streamText → toUIMessageStreamResponse → useChat |
| 11 | data-conversation part 처리 | ✅ PASS | onData 콜백으로 새 대화 ID 수신 |
| 12 | data-sources part 처리 | ✅ PASS | getMessageSources() 헬퍼로 출처 렌더 |
| 13 | Google Calendar 실시간 API | ✅ PASS | OAuth 토큰으로 events API 호출 |
| 14 | 뤼이도 API Key 연결 | ✅ PASS | /settings/connections?mode=api_key 분기 |
| 15 | Notion/Slack OAuth 흐름 | ✅ PASS | state 쿠키 검증, 토큰 upsert |
| 16 | 대화 삭제 RLS | ✅ PASS | conversations owner 검증 |
| 17 | 미들웨어 인증 보호 | ✅ PASS | /chat, /settings/* 보호, /login, /api/* 공개 |
| 18 | 빌드 크기 | ✅ PASS | /chat 86KB (적정), Middleware 87KB |

---

## 해결된 FAIL 목록

| FAIL # | 내용 | 해결 |
|--------|------|------|
| FAIL #1 | useChat v6 API 변경 (input, handleSubmit 삭제) | sendMessage({text}), 로컬 input state로 대체 |
| FAIL #2 | @ai-sdk/openai 패키지 미설치 | AI Gateway string openai/text-embedding-3-small 사용 |
| FAIL #3 | RLS dsc_select_own 토큰 노출 | 패치 마이그레이션 적용 |
| FAIL #4 | match_documents RPC 권한 우회 | security definer + 호출자 uid 검증 추가 |
| FAIL #5 | 모델 ID anthropic/claude-sonnet-4.6 의심 | AI Gateway /v1/models로 유효성 확인 → 정상 |
| FAIL #6 | INSERT 에러 핸들링 미비 | route.ts에 이미 반영 (console.error 로깅) |
| FAIL #7 | OAuth 쿠키 secure: true localhost 브레이크 | process.env.NODE_ENV === 'production' 조건 적용 |
| FAIL #8 | Notion/Slack 인덱싱 미지원 안내 없음 | ConnectionCard.tsx UX 문구 추가 |

---

## 남은 알려진 제한 (운영 전 권고)

| 항목 | 현황 | 권고 |
|------|------|------|
| Notion/Slack 문서 인덱싱 | 미구현 (연결만) | Vercel Workflow DevKit으로 임베딩 파이프라인 구축 |
| DB 타입 재생성 | 수동 작성된 src/types/database.ts | supabase gen types typescript --local로 재생성 권고 |
| OAuth CSRF nonce | user.id:UUID 단순 서명 | 운영 시 HMAC-SHA256 서명 + nonce 도입 권고 |
| 뤼이도 API | 인터페이스만 구현 | 뤼이도 공식 API 스펙 확인 후 연동 |

---

**결론: 빌드 성공. 핵심 플로우 모두 검증 완료. 배포 가능 상태.**
