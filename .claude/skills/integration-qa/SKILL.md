---
name: integration-qa
description: "웹 애플리케이션의 통합 정합성을 검증한다. API 응답-프론트 훅 교차 검증, 라우팅 경로 매핑, DB-API-UI 데이터 흐름, RLS 정책 완전성 검사. QA, 검증, 테스트, 통합 테스트, 경계면 검증, 빌드 확인 요청 시 사용."
---

# Integration QA

웹 애플리케이션의 모듈 간 경계면을 교차 비교하여 통합 정합성을 검증하는 스킬.

## 핵심 원칙
- "존재 확인"이 아니라 "교차 비교"를 수행한다
- 한쪽만 읽으면 안 된다 — 반드시 양쪽(생산자+소비자)을 동시에 비교한다
- `npm run build` 통과 ≠ 정상 동작 — TypeScript 제네릭 캐스팅으로 우회된 타입 안전성을 잡아야 한다

## 검증 체크리스트

### 1. API 응답 ↔ 프론트 타입 교차 검증

```
검증 단계:
1. 모든 API route/Supabase 쿼리의 응답 shape 추출
2. 대응하는 프론트 훅/컴포넌트의 타입 정의 확인
3. shape과 타입이 일치하는지 필드별 비교
4. 래핑 여부 확인 (API가 { data: [...] } 반환 시 프론트가 .data로 접근하는지)
```

**주의 패턴:**
- Supabase `.select('*')`는 모든 컬럼 반환 — 프론트가 일부만 기대하면 불일치
- `.select('id, title')` 축소 쿼리 — 프론트 타입에 없는 필드를 접근하면 undefined
- snake_case(DB) vs camelCase(프론트) 변환 일관성

### 2. 라우팅 정합성 검증

```
검증 단계:
1. src/app/ 하위 page.tsx 경로에서 URL 패턴 추출
   - (group)은 URL에서 제거
   - [param]은 동적 세그먼트
2. 코드 내 모든 href=, router.push(, redirect( 값 수집
3. 각 링크가 실제 존재하는 page와 매칭되는지 확인
```

**빈번한 실수:**
- route group `(dashboard)` 내부 페이지를 `/dashboard/page`로 링크 (URL에 group 포함하는 실수)
- 또는 반대로 실제 폴더 `dashboard/`가 있는데 group이라고 착각하고 `/page`로 링크

### 3. DB 스키마 → API → 프론트 데이터 흐름

```
검증 단계:
1. supabase/migrations/에서 테이블 컬럼명 추출
2. API/Supabase 쿼리에서 사용하는 컬럼명과 대조
3. 프론트 타입 정의의 필드명과 대조
4. 전체 흐름에서 snake_case/camelCase 변환이 일관되는지 확인
```

### 4. Supabase RLS 정책 완전성

```
검증 단계:
1. 모든 테이블에 RLS가 활성화(enable)되었는지 확인
2. 각 테이블에 SELECT/INSERT/UPDATE/DELETE 중 필요한 정책이 있는지 확인
3. auth.uid() 기반 정책이 올바른 컬럼을 참조하는지 확인
4. 공개 테이블(anon 접근)이 의도적인지 확인
```

### 5. 환경변수 검증

```
검증 단계:
1. 코드에서 참조하는 모든 환경변수(process.env.*, NEXT_PUBLIC_*) 수집
2. .env.local 또는 .env.example에 정의되어 있는지 확인
3. NEXT_PUBLIC_ 접두사가 필요한 변수(클라이언트에서 사용)에 올바르게 적용되었는지 확인
```

## 점진적 QA (Incremental)
전체 완성 후 1회가 아니라, 모듈 완성 시마다 실행한다:
- Backend가 테이블+API 완성 → 즉시 체크리스트 #1, #3, #4 수행
- Frontend가 페이지 완성 → 즉시 체크리스트 #1, #2 수행
- 전체 완성 → 체크리스트 #5 + 빌드 검증 수행

## 리포트 형식

```markdown
# QA 검증 리포트

## 요약
- 통과: N개
- 실패: N개
- 미검증: N개

## 상세

### [검증 영역]
- 판정: PASS | FAIL | SKIP
- 근거: [파일 경로:라인 번호]
- (FAIL 시) 수정 요청:
  - 대상: [frontend-dev | backend-dev]
  - 파일: [경로]
  - 수정: [구체적 방법]
```
