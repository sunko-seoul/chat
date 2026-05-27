# 디자인 시스템

회사 내부 데이터 통합 AI 챗봇. 최소 토큰으로 시작 — Tailwind + shadcn/ui 매핑을 전제로 한다.

## 1. 디자인 원칙

1. **읽기 중심** — 답변과 출처가 명확히 구분되어야 한다.
2. **단정한 도구감** — 화려한 그라데이션·그림자 지양. Linear / Notion 스타일.
3. **상태가 보이는 UI** — 데이터 소스 연결 상태, 검색 진행 상태가 항상 시각적으로 드러난다.
4. **다크 모드 우선** — 장시간 사용을 가정. 라이트 모드는 Phase 2.

---

## 2. 색상

다크 모드 기준. CSS 변수로 노출하고 shadcn/ui 토큰 규약과 정렬한다.

| 토큰 | 다크 값 | 라이트 값 | 용도 |
|------|---------|-----------|------|
| `--background` | `#0B0D10` | `#FFFFFF` | 페이지 배경 |
| `--foreground` | `#E6E8EB` | `#0B0D10` | 본문 텍스트 |
| `--muted` | `#1A1D21` | `#F4F5F7` | 사이드바, 카드 배경 |
| `--muted-foreground` | `#8A9099` | `#5C6168` | 보조 텍스트, 타임스탬프 |
| `--border` | `#26292E` | `#E4E6E9` | 구분선, 입력 테두리 |
| `--primary` | `#7C5CFF` | `#5B3BFF` | CTA 버튼, 활성 상태, 사용자 메시지 버블 |
| `--primary-foreground` | `#FFFFFF` | `#FFFFFF` | primary 위 텍스트 |
| `--accent` | `#1F2226` | `#EEF0F3` | hover 배경 |
| `--destructive` | `#E5484D` | `#E5484D` | 연결 해제, 에러 |

**데이터 소스 식별 색상 (출처 칩 전용):**

| 소스 | 색상 | 비고 |
|------|------|------|
| Notion | `#E6E8EB` (foreground) | 무채색 — 브랜드 로고에 의존 |
| Slack | `#4A154B` | 공식 브랜드 |
| Google Calendar | `#4285F4` | 공식 브랜드 |
| 뤼이도 (Ryido) | `#10B981` | 임의 지정 (Phase 1) |

원칙: primary는 1개. 소스 식별색은 칩/아이콘에만 사용하고 본문 UI에는 사용하지 않는다.

---

## 3. 타이포그래피

| 단계 | 크기 | 행간 | weight | 용도 |
|------|------|------|--------|------|
| `text-xs` | 12px | 16px | 500 | 타임스탬프, 출처 칩 라벨 |
| `text-sm` | 14px | 20px | 400 | 사이드바 대화 제목, 보조 정보 |
| `text-base` | 15px | 24px | 400 | 채팅 본문 (메시지) |
| `text-lg` | 18px | 28px | 600 | 페이지/섹션 제목 |
| `text-xl` | 22px | 30px | 600 | 로그인 페이지 헤드라인 |

**폰트 패밀리:**
- 본문 + 제목: `"Inter", "Pretendard Variable", system-ui, -apple-system, sans-serif`
  - 한글 우선 시 Pretendard, 폴백으로 Inter.
- 코드/모노: `"JetBrains Mono", ui-monospace, monospace` (RAG 결과의 인용 블록 등)

---

## 4. 스페이싱

4px 배수. Tailwind 기본 스케일과 일치.

```
4   8   12   16   24   32   48   64
```

**레이아웃 가이드:**
- 메인 채팅 사이드바 폭: `280px`
- 채팅 메시지 영역 최대 너비: `768px` (가운데 정렬)
- 카드 내부 패딩: `16px` (소) / `24px` (대)
- 컴포넌트 사이 간격: `12px` (밀집) / `24px` (섹션) / `48px` (페이지 헤더 아래)

---

## 5. 모서리 / 그림자

| 토큰 | 값 | 용도 |
|------|---|------|
| `radius-sm` | `6px` | 입력 필드, 작은 버튼 |
| `radius-md` | `10px` | 카드, 메시지 버블 |
| `radius-lg` | `16px` | 모달, 큰 컨테이너 |
| `shadow-sm` | `0 1px 2px rgba(0,0,0,0.3)` | 카드 hover |
| `shadow-md` | `0 8px 24px rgba(0,0,0,0.4)` | 모달, 드롭다운 |

---

## 6. 컴포넌트 목록

shadcn/ui로 설치할 컴포넌트와 커스텀 컴포넌트를 구분한다.

### 6.1 shadcn/ui 설치 대상
- `button` (variant: default / outline / ghost / destructive)
- `input`, `textarea`
- `label`
- `card`
- `avatar`
- `dialog` (확인 모달)
- `toast` (sonner)
- `dropdown-menu` (사용자 메뉴)
- `separator`
- `skeleton` (로딩)
- `badge` (출처 칩 base)

### 6.2 커스텀 컴포넌트

#### `<ChatMessage>`
역할별 두 변형. 사용자 메시지는 우측 정렬·primary 배경, AI 메시지는 좌측 정렬·muted 배경.

| Prop | 타입 | 설명 |
|------|------|------|
| `role` | `"user" \| "assistant"` | 정렬·색상 분기 |
| `content` | `string` (markdown) | 본문 |
| `sources` | `Source[]` | 출처 칩 배열 (assistant만) |
| `timestamp` | `Date` | 메시지 시각 |

#### `<SourceChip>`
출처를 표시하는 작은 칩. 클릭 시 원본 링크로 이동.

- 좌측: 16px 소스 아이콘
- 우측: 문서 제목 (최대 24자, ellipsis)
- 배경: `--muted`, 테두리: `--border`, hover 시 `--accent`

#### `<ConversationListItem>`
사이드바의 대화 목록 한 줄.

- 활성 상태: 배경 `--accent`, 좌측 2px primary 인디케이터
- 호버: 배경 `--accent`
- 우측 hover 시 더보기(`⋯`) 버튼 노출 → 이름 변경 / 삭제

#### `<ConnectionCard>`
`/settings/connections` 페이지의 데이터 소스 카드.

| 영역 | 내용 |
|------|------|
| 좌측 | 32x32 소스 아이콘 |
| 중앙 | 소스 이름 + 상태 라벨 (연결됨 / 미연결) + 마지막 동기화 시각 |
| 우측 | "연결" (primary) 또는 "해제" (destructive outline) 버튼 |

#### `<ChatComposer>`
하단 입력창. 자동 높이 textarea + 전송 버튼.

- placeholder: "Notion, Slack, 캘린더, 뤼이도에 무엇이든 물어보세요"
- 단축키: `Enter` 전송 / `Shift+Enter` 줄바꿈
- 상단에 연결되지 않은 소스가 있으면 안내 배너 슬롯

#### `<EmptyState>`
연결된 소스가 없거나 검색 결과가 없을 때 표시. 아이콘 + 한 줄 설명 + CTA 버튼.

---

## 7. 반응형 전략

| 브레이크포인트 | 폭 | 처리 |
|----------------|---|------|
| 모바일 | `< 768px` | 사이드바를 햄버거 메뉴 → drawer로 전환. 채팅 영역 풀폭. |
| 태블릿 | `768–1024px` | 사이드바 접기 가능. 기본은 접힘. |
| 데스크톱 | `≥ 1024px` | 사이드바 280px 고정. |

Phase 1은 데스크톱을 우선 완성하고, 모바일은 채팅 페이지만 보장한다.

---

## 8. 아이콘

`lucide-react` 사용.

| 용도 | 아이콘 |
|------|--------|
| 새 대화 | `Plus` 또는 `MessageSquarePlus` |
| 설정 | `Settings` |
| 연결 | `Plug` |
| 사용자 | `User` |
| 보내기 | `ArrowUp` |
| 더보기 | `MoreHorizontal` |
| 로그아웃 | `LogOut` |
| 외부 링크 (출처) | `ExternalLink` |
| 체크 (연결됨) | `CheckCircle2` |
| 경고 (만료) | `AlertTriangle` |

---

## 9. 모션

최소화. 절대 필요한 곳에만 사용.

| 트리거 | 효과 | 지속 |
|--------|------|------|
| 메시지 추가 | fade + 4px translateY | 150ms |
| 모달 진입 | fade + scale(0.96 → 1) | 180ms |
| hover | background 전환 | 100ms |
| 로딩 | 점 3개 typing indicator | 1.4s loop |

Reduced motion 환경에서는 모두 비활성화한다.
