# gonggu-ops — Claude 작업 지침

## Papyrus (Second Brain)

이 프로젝트는 `docs/papyrus/`에 PARA 기반 문서 시스템을 운영한다.

**세션 시작 시 반드시 읽을 것:**
1. `docs/papyrus/INDEX.md`
2. `docs/papyrus/projects/gonggu-ops/Architecture.md`
3. `docs/papyrus/projects/gonggu-ops/_knowledge.md`
4. `docs/papyrus/projects/gonggu-ops/records/` 의 최근 파일 1~3건
5. **`docs/papyrus/lessons/active/` 의 모든 파일** — 이번 세션에서 반드시 지킬 규칙들. 이 단계는 생략 금지.

## 자동 사이클 (Multi-Agent)

`/auto-cycle` 슬래시 커맨드로 한 사이클(설계→구현→테스트→리뷰→문서화→커밋/PR)을 자동 실행할 수 있다.
- 백로그: `docs/papyrus/backlog.md`
- 에이전트: `.claude/agents/{planner,implementer,tester,reviewer,doc-keeper}.md`
- 게이트: 작업 선정 후 / 커밋 전 — 사용자 승인 필수
- 사이클 1회 = 작업 1건. 사용자가 큰 작업을 요청하면 backlog 에 분할해 등록한 뒤 사이클을 돌리는 것을 권장.

## Feedback Loop (Lessons)

- 사용자가 무언가를 **지적/교정**하면 즉시 `/lesson "<지적 내용>"` 슬래시 커맨드를 호출하여 기록한다. 같은 지적을 두 번 받지 않는 것이 목표.
- 작업 종료 직전 회고 작성 후, 의미 있는 회고가 쌓였다면 `/retro` 실행을 사용자에게 제안한다.
- `lessons/active/` 에 들어 있는 규칙을 위반하면 안 된다. 위반한 경우 해당 lesson의 `hit_count` 가 증가하며, 누적되면 `promoted/` 로 승격되어 이 CLAUDE.md 본문에 영구 편입된다.

**작업 종료 직전(Stop hook 발동 전) 반드시 할 것:**
- `docs/papyrus/projects/gonggu-ops/records/YYYY-MM-DD-<slug>.md` 파일을 생성하여 작업보고서를 작성한다.
- 템플릿: `docs/papyrus/templates/record.md`
- 항목: 지시사항 / 작업내용 / 결과 / 추후 작업 추천 / 회고(잘한 점·못한 점) / 통계 / 관련 문서
- 작업 중 새롭게 알게 된 도메인 지식·함정은 `_knowledge.md`에 추가한다.

Stop hook이 Record 누락을 감지하면 경고하므로, 세션 종료 전에 꼭 작성한다.
