# AX Academy New Chatbot

## 기술 스택
- Frontend: Next.js App Router
- Backend: Supabase (DB, Auth, RLS)
- 배포: Vercel

## 하네스: 풀스택 웹 개발

**목표:** Next.js + Supabase 기반 웹앱을 와이어프레임부터 배포까지 에이전트 팀으로 구현

**트리거:** 웹사이트/웹앱 개발, 페이지 추가, 기능 구현, 디자인 수정, API 수정, QA 검증 등 풀스택 개발 작업 요청 시 `fullstack-orchestrator` 스킬을 사용하라. 단순 질문은 직접 응답 가능.

**변경 이력:**
| 날짜 | 변경 내용 | 대상 | 사유 |
|------|----------|------|------|
| 2026-05-26 | 초기 구성 | 전체 | 풀스택 개발 하네스 신규 구축 |
| 2026-05-27 | superpowers/gstack 스킬 연동 | 오케스트레이터 + 에이전트 4개 | Phase 1(스펙), Phase 4(브라우저QA+디자인리뷰), Phase 5(배포) 추가. 에이전트에 debugging/investigate/design-consultation 참조 추가 |

## Skill routing

When the user's request matches an available skill, ALWAYS invoke it using the Skill
tool as your FIRST action. Do NOT answer directly, do NOT use other tools first.
The skill has specialized workflows that produce better results than ad-hoc answers.

Key routing rules:
- Product ideas, "is this worth building", brainstorming → invoke office-hours
- Bugs, errors, "why is this broken", 500 errors → invoke investigate
- Ship, deploy, push, create PR → invoke ship
- QA, test the site, find bugs → invoke qa
- Code review, check my diff → invoke review
- Update docs after shipping → invoke document-release
- Weekly retro → invoke retro
- Design system, brand → invoke design-consultation
- Visual audit, design polish → invoke design-review
- Architecture review → invoke plan-eng-review
- Save progress, checkpoint, resume → invoke checkpoint
- Code quality, health check → invoke health
- Spec, requirements, "뭘 만들어야 할지 정리", 기획 → invoke spec
- Feature brainstorm, 기능 탐색, 아이디어 → invoke brainstorming
- 완료 확인, "진짜 됐나", verification → invoke verification-before-completion
