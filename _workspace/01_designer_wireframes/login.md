# 와이어프레임: `/login`

이메일/비밀번호 로그인 페이지. Supabase Auth.

## 레이아웃 (Desktop ≥ 1024px)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│                                                                 │
│                                                                 │
│                  ┌─────────────────────────────┐                │
│                  │                             │                │
│                  │   ▣  AX Academy             │  ← 로고+워드마크 │
│                  │                             │                │
│                  │   다시 오신 것을 환영해요    │  ← text-xl/600  │
│                  │   회사 데이터에 질문하세요   │  ← text-sm/muted│
│                  │                             │                │
│                  │   ┌───────────────────────┐ │                │
│                  │   │ 이메일                │ │  ← Label sm     │
│                  │   ├───────────────────────┤ │                │
│                  │   │ you@company.com       │ │  ← Input        │
│                  │   └───────────────────────┘ │                │
│                  │                             │                │
│                  │   ┌───────────────────────┐ │                │
│                  │   │ 비밀번호              │ │                │
│                  │   ├───────────────────────┤ │                │
│                  │   │ ••••••••••       👁   │ │  ← Input+toggle │
│                  │   └───────────────────────┘ │                │
│                  │                             │                │
│                  │           비밀번호를 잊으셨나요? │  ← link xs right│
│                  │                             │                │
│                  │   ┌───────────────────────┐ │                │
│                  │   │      로그인           │ │  ← Button primary│
│                  │   └───────────────────────┘ │                │
│                  │                             │                │
│                  │   ─────────────────────────  │                │
│                  │                             │                │
│                  │   계정이 없으신가요?         │  ← text-sm/muted│
│                  │   관리자에게 문의해 주세요.   │                │
│                  │                             │                │
│                  └─────────────────────────────┘                │
│                                                                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
        background: var(--background)
        card width: 400px, padding: 32px, radius-lg, border 1px
```

## 레이아웃 (Mobile < 768px)

```
┌──────────────────────────┐
│                          │
│  ▣  AX Academy           │
│                          │
│  다시 오신 것을 환영해요  │
│  회사 데이터에 질문하세요 │
│                          │
│  이메일                  │
│  ┌────────────────────┐  │
│  │ you@company.com    │  │
│  └────────────────────┘  │
│                          │
│  비밀번호                │
│  ┌────────────────────┐  │
│  │ ••••••••••     👁  │  │
│  └────────────────────┘  │
│                          │
│       비밀번호를 잊으셨나요? │
│                          │
│  ┌────────────────────┐  │
│  │     로그인         │  │
│  └────────────────────┘  │
│                          │
└──────────────────────────┘
   card: 풀폭 - 24px margin
```

## 상태 변형

### A. 기본
- 입력 필드: border `--border`, focus 시 `--primary` ring
- 로그인 버튼: 입력 둘 다 비었으면 `disabled` (opacity 60%)

### B. 인증 실패
이메일 필드 아래가 아닌, 폼 상단에 inline alert (5번 컴포넌트 명세 참조).

```
┌─────────────────────────────┐
│   ⚠ 이메일 또는 비밀번호가  │  ← bg: destructive/12% 
│   올바르지 않습니다           │  ← text: destructive
└─────────────────────────────┘
```

### C. 제출 중
- 버튼 라벨 → "로그인 중..."
- 버튼에 좌측 스피너 (16px)
- 모든 입력 + 버튼 `disabled`

## 컴포넌트 명세

| 컴포넌트 | shadcn | 토큰 |
|----------|--------|------|
| 카드 컨테이너 | `Card` | `radius-lg`, bg `--background`, border `--border`, max-w 400px |
| 입력 필드 | `Input` | `radius-sm`, height 40px, padding-x 12px |
| 비밀번호 토글 | custom IconButton | right inset 8px, icon `Eye` / `EyeOff` |
| 로그인 버튼 | `Button` variant=default | full width, height 44px |
| 인라인 알림 | `Alert` variant=destructive | margin-bottom 16px |

## 인터랙션 (data-action)

| 요소 | data-action | 동작 |
|------|-------------|------|
| 로그인 버튼 | `auth:sign-in` | `supabase.auth.signInWithPassword({ email, password })` |
| 비밀번호 토글 | `ui:toggle-password-visibility` | input type 전환 |
| 비밀번호 재설정 링크 | `auth:request-reset` | Phase 2 — 현재는 mailto:admin |

## 검증 규칙

- 이메일: HTML5 `type="email"` + `required`
- 비밀번호: `required`, minLength 8
- 클라이언트 검증 실패 시 inline 메시지 (필드 하단 text-xs destructive)

## 접근성

- 폼 요소 모두 `<label htmlFor>` 연결
- 인증 실패 알림에 `role="alert"` + `aria-live="polite"`
- 비밀번호 토글 버튼에 `aria-label="비밀번호 표시 전환"`
- 탭 순서: 이메일 → 비밀번호 → 토글 → 비밀번호 재설정 → 로그인
