---
name: fullstack-orchestrator
description: "풀스택 웹사이트 개발 팀을 조율하는 오케스트레이터. Next.js + Supabase 기반 웹앱을 스펙 정의부터 배포까지 파이프라인으로 처리. 웹사이트 만들어줘, 웹앱 개발, 풀스택 구현, 사이트 구축, 앱 개발 요청 시 사용. 후속 작업: 디자인 수정, 페이지 추가, API 수정, 기능 추가, 버그 수정, 다시 실행, 부분 재실행, 결과 개선, QA 재검증, 배포 요청 시에도 반드시 이 스킬을 사용."
---

# Fullstack Web Development Orchestrator

Next.js App Router + Supabase 기반 풀스택 웹 애플리케이션을 스펙 정의부터 배포까지 조율하는 오케스트레이터.

## 실행 모드: 하이브리드

| Phase | 모드 | 이유 |
|-------|------|------|
| Phase 1 (스펙) | 직접 실행 | Skill 호출만으로 충분, 에이전트 불필요 |
| Phase 2 (디자인) | 서브 에이전트 | Designer 단독 작업, 팀 통신 불필요 |
| Phase 3 (구현+QA) | 에이전트 팀 | Frontend↔Backend API 계약 실시간 조율 + QA 점진적 검증 |
| Phase 4 (최종 검증) | 서브 에이전트 + Skill | 코드 QA + 브라우저 QA + 디자인 리뷰 |
| Phase 5 (배포) | 직접 실행 | Skill 호출로 리뷰→배포 |

## 에이전트 구성

| 에이전트 | 타입 | 역할 | 스킬 | 출력 |
|---------|------|------|------|------|
| designer | general-purpose | 와이어프레임, 디자인 시스템 | wireframe-design | `_workspace/01_designer_*` |
| frontend-dev | general-purpose | Next.js 구현 | nextjs-build | `src/` |
| backend-dev | general-purpose | Supabase 스키마/RLS/API | supabase-build | `supabase/`, `src/lib/supabase/` |
| qa-inspector | general-purpose | 통합 정합성 검증 | integration-qa | `_workspace/03_qa_report.md` |

## 외부 스킬 연동

오케스트레이터가 적절한 시점에 호출하는 외부 플러그인 스킬:

| 스킬 | 출처 | 호출 시점 | 조건 |
|------|------|----------|------|
| `spec` | gstack | Phase 1 | 요구사항이 모호할 때 |
| `brainstorming` | superpowers | Phase 1 | 기능/기술 선택이 필요할 때 |
| `design-consultation` | gstack | Phase 2 | 디자인 시스템 리서치 필요 시 |
| `systematic-debugging` | superpowers | Phase 3 | 구현 중 버그 발생 시 |
| `investigate` | gstack | Phase 3 | 복잡한 런타임 에러 시 |
| `browse` | gstack | Phase 4 | 헤드리스 브라우저 렌더링 검증 |
| `qa` | gstack | Phase 4 | 체계적 브라우저 QA + 자동 수정 |
| `design-review` | gstack | Phase 4 | 구현된 화면의 시각적 품질 검증 |
| `verification-before-completion` | superpowers | Phase 4 끝 | 완료 선언 전 증거 확인 |
| `review` | gstack | Phase 5 | PR 전 코드 리뷰 |
| `ship` | gstack | Phase 5 | 커밋→PR→배포 |

## 워크플로우

### Phase 0: 컨텍스트 확인

기존 산출물 존재 여부로 실행 모드를 결정한다:

1. `_workspace/` 디렉토리 존재 여부 확인
2. 분기:
   - **`_workspace/` 미존재** → 초기 실행. Phase 1로 진행
   - **`_workspace/` 존재 + 부분 수정 요청** → 부분 재실행. 해당 에이전트만 재호출
   - **`_workspace/` 존재 + 새 입력** → 새 실행. 기존 `_workspace/`를 `_workspace_{timestamp}/`로 이동
3. 기존 `src/`, `supabase/` 코드가 있으면 에이전트에게 기존 코드 존재를 알려 이어서 작업하도록 지시
4. **요구사항 명확성 판단** — 사용자 입력이 아래 기준을 충족하는지 확인:
   - 핵심 기능이 구체적으로 명시됨 (예: "할일 CRUD + 로그인")
   - 대상 사용자가 유추 가능함
   - 데이터 모델이 추론 가능함
   → 미충족 시 Phase 1 실행, 충족 시 Phase 1 건너뛰고 Phase 2로 진행

### Phase 1: 스펙 정의 (조건부)
**실행 모드:** 직접 실행

요구사항이 모호할 때만 실행한다. 이미 구체적이면 Phase 2로 건너뛴다.

1. `Skill(skill: "spec")` 호출하여 모호한 요구사항을 정밀 스펙으로 변환
   - 기능/기술 선택이 필요하면 `Skill(skill: "brainstorming")` 호출
2. 스펙 산출물을 `_workspace/00_spec.md`에 저장
3. 사용자에게 스펙 확인 요청 → 승인 시 Phase 2 진행

### Phase 2: 디자인 (서브 에이전트)
**실행 모드:** 서브 에이전트

1. `_workspace/` 생성 (초기 실행 시)
2. Designer 서브 에이전트 호출:
   ```
   Agent(
     description: "와이어프레임 및 디자인 시스템 생성",
     prompt: "당신은 designer 에이전트입니다. .claude/agents/designer.md의 역할을 수행합니다.
       Skill 도구로 wireframe-design 스킬을 호출하여 작업하세요.
       디자인 시스템 결정이 어려우면 Skill(skill: 'design-consultation')을 먼저 호출하세요.
       사용자 요구사항: {요구사항 또는 _workspace/00_spec.md 참조}
       산출물 경로: _workspace/01_designer_*",
     subagent_type: "designer",
     model: "opus"
   )
   ```
3. 산출물 확인:
   - `_workspace/01_designer_user-flow.md`
   - `_workspace/01_designer_design-system.md`
   - `_workspace/01_designer_wireframes/`

### Phase 3: 구현 + 점진적 QA (에이전트 팀)
**실행 모드:** 에이전트 팀

1. 팀 구성:
   ```
   TeamCreate(
     team_name: "fullstack-team",
     members: [
       {
         name: "frontend-dev",
         agent_type: "frontend-dev",
         model: "opus",
         prompt: "당신은 frontend-dev 에이전트입니다. .claude/agents/frontend-dev.md의 역할을 수행합니다.
           Skill 도구로 nextjs-build 스킬을 호출하여 작업하세요.
           디자인 산출물: _workspace/01_designer_* 파일들을 Read로 참조하세요.
           Backend의 API 계약: _workspace/02_backend_api-contracts.md를 참조하세요.
           모듈 완성 시 qa-inspector에게 SendMessage로 검증 요청하세요.
           버그 발생 시: Skill(skill: 'systematic-debugging')을 호출하여 체계적으로 디버깅하세요."
       },
       {
         name: "backend-dev",
         agent_type: "backend-dev",
         model: "opus",
         prompt: "당신은 backend-dev 에이전트입니다. .claude/agents/backend-dev.md의 역할을 수행합니다.
           Skill 도구로 supabase-build 스킬을 호출하여 작업하세요.
           사용자 흐름: _workspace/01_designer_user-flow.md를 Read로 참조하세요.
           API 계약을 _workspace/02_backend_api-contracts.md에 작성하고 frontend-dev에게 SendMessage로 알려주세요.
           모듈 완성 시 qa-inspector에게 SendMessage로 검증 요청하세요.
           버그 발생 시: Skill(skill: 'systematic-debugging')을 호출하여 체계적으로 디버깅하세요."
       },
       {
         name: "qa-inspector",
         agent_type: "qa-inspector",
         model: "opus",
         prompt: "당신은 qa-inspector 에이전트입니다. .claude/agents/qa-inspector.md의 역할을 수행합니다.
           Skill 도구로 integration-qa 스킬을 호출하여 작업하세요.
           Frontend/Backend로부터 모듈 완성 알림을 받으면 즉시 해당 모듈의 경계면을 교차 검증하세요.
           발견 사항은 해당 에이전트에게 SendMessage로 구체적 수정 요청하세요.
           복잡한 런타임 에러 발견 시: Skill(skill: 'investigate')을 호출하여 근본 원인을 추적하세요.
           검증 결과를 _workspace/03_qa_report.md에 기록하세요."
       }
     ]
   )
   ```

2. 작업 등록:
   ```
   TaskCreate(tasks: [
     { title: "Supabase 프로젝트 설정 + 스키마 설계", assignee: "backend-dev" },
     { title: "RLS 정책 + 인증 설정", assignee: "backend-dev", depends_on: ["스키마 설계"] },
     { title: "API 계약 문서 작성", assignee: "backend-dev", depends_on: ["스키마 설계"] },
     { title: "Next.js 프로젝트 초기화 + Supabase 연동", assignee: "frontend-dev" },
     { title: "레이아웃 + 네비게이션 구현", assignee: "frontend-dev" },
     { title: "인증 페이지 구현", assignee: "frontend-dev", depends_on: ["인증 설정"] },
     { title: "핵심 기능 페이지 구현", assignee: "frontend-dev", depends_on: ["API 계약 문서"] },
     { title: "점진적 QA 검증", assignee: "qa-inspector" },
   ])
   ```

3. **팀원 간 통신 규칙:**
   - backend-dev → frontend-dev: API 계약 문서 완성 알림, 스키마 변경 알림
   - frontend-dev → backend-dev: 추가 API/데이터 요청
   - frontend-dev/backend-dev → qa-inspector: 모듈 완성 검증 요청
   - qa-inspector → frontend-dev/backend-dev: 경계면 불일치 수정 요청

4. **리더 모니터링:**
   - 팀원 유휴 알림 수신 시 진행 상황 확인
   - 전체 TaskGet으로 진행률 확인
   - 충돌/블로킹 시 중재

### Phase 4: 최종 검증 (코드 + 브라우저 + 디자인)
**실행 모드:** 서브 에이전트 + 직접 실행

Phase 3 팀을 정리한 뒤, 3중 검증을 수행한다.

#### 4-1. 코드 레벨 최종 QA
1. Phase 3 팀 정리 (TeamDelete)
2. QA 서브 에이전트로 최종 통합 검증:
   ```
   Agent(
     description: "최종 통합 QA 검증",
     prompt: "최종 통합 검증을 수행합니다.
       1. npm run build 실행하여 빌드 성공 확인
       2. integration-qa 스킬의 전체 체크리스트 수행
       3. 환경변수 검증
       4. 결과를 _workspace/03_qa_final_report.md에 작성",
     subagent_type: "qa-inspector",
     model: "opus"
   )
   ```

#### 4-2. 브라우저 레벨 QA
3. dev 서버를 띄운 뒤 `Skill(skill: "qa")` 호출:
   - 각 페이지 렌더링 정상 여부
   - 네비게이션/라우팅 동작
   - 폼 제출, 버튼 클릭 등 인터랙션
   - 반응형 레이아웃
   - 발견된 이슈는 `qa` 스킬이 자동 수정 시도

#### 4-3. 디자인 리뷰
4. `Skill(skill: "design-review")` 호출하여 구현된 화면의 시각적 품질 검증:
   - 스페이싱/정렬 일관성
   - 타이포그래피 계층
   - AI slop 패턴 감지 (generic한 디자인 탈피)
   - 발견 이슈 자동 수정

#### 4-4. 완료 전 검증
5. `Skill(skill: "verification-before-completion")` 호출:
   - 빌드 성공 증거 확인
   - 주요 기능 동작 증거 확인
   - 미해결 이슈 없음 확인

### Phase 5: 정리 + 배포
1. `_workspace/` 보존 (사후 검증 추적용)
2. 사용자에게 결과 요약:
   - 생성된 페이지 목록
   - DB 테이블 구조
   - QA 검증 결과 (코드/브라우저/디자인 각각 통과 여부)
3. **배포:**
   - 사용자가 배포를 요청하면 `Skill(skill: "review")` → `Skill(skill: "ship")` 순서로 실행
   - 요청하지 않으면 환경변수 설정 + 배포 방법 안내로 마무리

## 데이터 흐름

```
[오케스트레이터]
    │
    ├── Phase 0: 컨텍스트 + 요구사항 명확성 확인
    │
    ├── Phase 1: Skill(spec/brainstorming) → _workspace/00_spec.md (조건부)
    │
    ├── Phase 2: Agent(designer) → _workspace/01_designer_*
    │
    ├── Phase 3: TeamCreate(fullstack-team)
    │     ├── backend-dev ──→ supabase/migrations/, _workspace/02_backend_api-contracts.md
    │     │        ↕ SendMessage
    │     ├── frontend-dev ──→ src/app/, src/components/, src/hooks/
    │     │        ↕ SendMessage
    │     └── qa-inspector ──→ _workspace/03_qa_report.md
    │
    ├── Phase 4: Agent(qa) + Skill(qa/browse) + Skill(design-review) + Skill(verification)
    │     → _workspace/03_qa_final_report.md
    │
    └── Phase 5: 결과 요약 + Skill(review → ship) (요청 시)
```

## 에러 핸들링

| 상황 | 전략 |
|------|------|
| 스펙 불명확 | `spec` 스킬로 구조화. 실패 시 사용자에게 핵심 기능 명시 요청 |
| Designer 실패 | 1회 재시도. 재실패 시 사용자에게 요구사항 명확화 요청 |
| 팀원 1명 실패 | 리더가 SendMessage로 상태 확인 → 재시작 또는 나머지 팀원이 대체 |
| 구현 중 버그 | 해당 에이전트가 `systematic-debugging` 스킬로 체계적 디버깅 |
| 복잡한 런타임 에러 | QA가 `investigate` 스킬로 근본 원인 추적 |
| 빌드 에러 | QA가 에러 로그를 해당 에이전트에게 전달, 수정 후 재빌드 |
| API 계약 불일치 | QA가 양쪽에 수정 요청, 계약 문서 업데이트 |
| 브라우저 QA 실패 | `qa` 스킬이 자동 수정 시도. 실패 시 리포트에 기록 |
| 디자인 리뷰 실패 | `design-review` 스킬이 자동 수정. 구조적 문제는 리포트에 기록 |
| 팀원 과반 실패 | 사용자에게 알리고 진행 여부 확인 |

## 테스트 시나리오

### 정상 흐름
1. 사용자가 "할일 관리 웹앱을 만들어줘"를 입력
2. Phase 0: 요구사항 충분 → Phase 1 건너뜀
3. Phase 2: Designer가 와이어프레임 + 디자인 시스템 생성
4. Phase 3: Backend가 todos 테이블 + RLS, Frontend가 페이지 구현, QA가 점진적 검증
5. Phase 4: 코드 QA 통과 → 브라우저 QA로 렌더링/인터랙션 검증 → 디자인 리뷰 → verification 통과
6. Phase 5: 결과 요약 보고

### 모호한 요구사항 흐름
1. 사용자가 "교육 관련 웹사이트 만들어줘"를 입력
2. Phase 0: 핵심 기능 불명확 → Phase 1 실행
3. Phase 1: `spec` 스킬로 대상/기능/데이터 정의 → 사용자 확인
4. 이후 정상 흐름과 동일

### 에러 흐름
1. Phase 3에서 frontend-dev가 API 응답 shape을 잘못 매핑
2. qa-inspector가 교차 검증에서 발견 → `investigate`로 원인 추적
3. qa-inspector → frontend-dev에게 구체적 수정 요청 (파일:라인 + 올바른 shape)
4. frontend-dev가 수정 후 qa-inspector에게 재검증 요청
5. 재검증 통과 → Phase 4 진행
