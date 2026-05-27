---
name: supabase-build
description: "Supabase 백엔드를 구현한다. DB 스키마 설계, SQL 마이그레이션, RLS 정책, 인증 설정, Edge Functions. Supabase 스키마, 테이블, RLS, 마이그레이션, 백엔드 API 구현 시 사용."
---

# Supabase Backend Build

Supabase 기반 백엔드 구현 가이드.

## 워크플로우

### Step 1: 스키마 설계
1. 사용자 흐름에서 필요한 엔터티(테이블)를 도출한다
2. 엔터티 간 관계(1:N, N:M)를 정의한다
3. 각 테이블의 컬럼, 타입, 제약 조건을 설계한다

**네이밍 규칙:**
- 테이블명: 복수형 snake_case (`user_profiles`, `chat_messages`)
- 컬럼명: snake_case (`created_at`, `user_id`)
- FK: `{참조테이블_단수}_id` (`user_id`, `project_id`)

### Step 2: 마이그레이션 작성
`supabase/migrations/` 디렉토리에 순차적 SQL 파일로 작성한다.

```sql
-- supabase/migrations/001_create_tables.sql

-- RLS 활성화를 테이블 생성과 함께 처리
create table public.items (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  content text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.items enable row level security;
```

### Step 3: RLS 정책 설계
모든 테이블에 RLS를 활성화하고 최소 권한 정책을 적용한다.

**기본 패턴:**
```sql
-- 본인 데이터만 조회
create policy "Users can view own items"
  on public.items for select
  using (auth.uid() = user_id);

-- 본인만 생성
create policy "Users can create own items"
  on public.items for insert
  with check (auth.uid() = user_id);

-- 본인만 수정
create policy "Users can update own items"
  on public.items for update
  using (auth.uid() = user_id);

-- 본인만 삭제
create policy "Users can delete own items"
  on public.items for delete
  using (auth.uid() = user_id);
```

**RLS 체크리스트:**
- 모든 테이블에 `enable row level security` 적용했는가
- 인증 없이 접근 가능해야 하는 테이블에만 `anon` 역할 정책이 있는가
- FK 참조 테이블의 정책이 일관되는가

### Step 4: 인증 설정
Supabase Auth를 사용한 인증 흐름:

```typescript
// 회원가입
const { data, error } = await supabase.auth.signUp({
  email, password
})

// 로그인
const { data, error } = await supabase.auth.signInWithPassword({
  email, password
})

// 세션 확인
const { data: { user } } = await supabase.auth.getUser()
```

### Step 5: API 계약 문서화
Frontend와 공유할 API 계약을 `_workspace/02_backend_api-contracts.md`에 작성한다:

```markdown
## [테이블명]

### 조회
- Supabase 쿼리: `supabase.from('items').select('*')`
- 응답 shape: `Item[]`
- 타입:
  ```typescript
  type Item = {
    id: string
    user_id: string
    title: string
    content: string | null
    created_at: string
    updated_at: string
  }
  ```
```

이 문서는 Frontend가 훅을 작성할 때 참조하고, QA가 교차 검증할 때 기준으로 사용한다.

## snake_case → camelCase 전략
Supabase는 snake_case를 반환하므로, 프론트엔드와의 일관성을 위해 전략을 선택한다:
1. **snake_case 그대로 사용** (권장) — 변환 레이어 없이 타입을 일치시킨다
2. **API 레이어에서 변환** — Route Handler에서 camelCase로 변환 후 반환

어떤 전략이든 프론트엔드 타입과 일치해야 한다. 혼용은 버그의 원인.

## 구현 순서
1. Supabase 프로젝트 설정 (환경변수)
2. 스키마 설계 + 마이그레이션 작성
3. RLS 정책 적용
4. 인증 흐름 설정
5. API 계약 문서 작성 → frontend-dev에게 공유
6. 각 테이블/API 완성 시 qa-inspector에게 검증 요청
