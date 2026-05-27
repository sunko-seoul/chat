---
name: nextjs-build
description: "Next.js App Router 기반 프론트엔드를 구현한다. 프로젝트 셋업, 페이지/컴포넌트/훅 작성, Supabase 클라이언트 연동, 서버/클라이언트 컴포넌트 분리. Next.js 구현, 프론트엔드 개발, 페이지 작성, 컴포넌트 구현 시 사용."
---

# Next.js App Router Build

Next.js App Router 기반 프론트엔드 구현 가이드.

## 프로젝트 구조

```
src/
├── app/
│   ├── layout.tsx          # 루트 레이아웃
│   ├── page.tsx            # 랜딩 페이지
│   ├── (auth)/             # 인증 관련 route group
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── (dashboard)/        # 대시보드 route group
│   │   ├── layout.tsx      # 대시보드 레이아웃 (사이드바 등)
│   │   └── .../page.tsx
│   └── api/                # Route Handlers (필요 시)
├── components/
│   ├── ui/                 # 재사용 UI 컴포넌트
│   └── [feature]/          # 기능별 컴포넌트
├── hooks/                  # 커스텀 훅
├── lib/
│   ├── supabase/
│   │   ├── server.ts       # 서버용 클라이언트
│   │   └── client.ts       # 브라우저용 클라이언트
│   └── utils.ts
└── types/                  # 타입 정의
```

## 핵심 패턴

### 서버 vs 클라이언트 컴포넌트
- **기본은 서버 컴포넌트** — 데이터 fetching, 레이아웃, 정적 콘텐츠
- **클라이언트는 필요한 곳만** — 이벤트 핸들러, useState/useEffect, 브라우저 API
- 클라이언트 컴포넌트는 최대한 작게, 말단(leaf)에 배치한다

### Supabase 클라이언트 설정
```typescript
// src/lib/supabase/server.ts — 서버 컴포넌트/Route Handler에서 사용
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// src/lib/supabase/client.ts — 클라이언트 컴포넌트에서 사용
import { createBrowserClient } from '@supabase/ssr'
```

서버용과 브라우저용을 분리하는 이유: 서버에서는 쿠키 기반 세션, 브라우저에서는 로컬 스토리지 기반 세션을 사용하기 때문이다.

### 데이터 Fetching
```typescript
// 서버 컴포넌트에서 직접 fetch (권장)
export default async function Page() {
  const supabase = await createClient()
  const { data } = await supabase.from('items').select('*')
  return <ItemList items={data} />
}
```

### API 응답 shape 매칭
API 응답을 프론트에서 사용할 때, shape이 정확히 일치하는지 확인한다:
- API가 `{ items: [...] }`를 반환하면, 프론트에서 `.items`로 접근해야 한다
- snake_case → camelCase 변환이 일관되게 적용되어야 한다
- Supabase 자동 생성 타입과 실제 select 결과의 shape이 일치하는지 확인

### 라우팅 주의사항
- route group `(group)`은 URL에 포함되지 않는다
- `href` 값은 반드시 실제 page 파일 경로 기반으로 작성한다
- 동적 세그먼트 `[id]`는 실제 값으로 채워지는지 확인한다

## 구현 순서
1. 프로젝트 초기화 (`create-next-app`) + Supabase 패키지 설치
2. Supabase 클라이언트 설정 (`src/lib/supabase/`)
3. 루트 레이아웃 + 네비게이션 구현
4. 인증 페이지 (로그인/회원가입) 구현
5. 핵심 기능 페이지 순차 구현
6. 각 페이지 완성 시 qa-inspector에게 검증 요청

## 의존성
- `@supabase/ssr` — Supabase SSR 클라이언트
- `@supabase/supabase-js` — Supabase JS 클라이언트
- 디자인 시스템에 따른 UI 라이브러리 (shadcn/ui 등)
