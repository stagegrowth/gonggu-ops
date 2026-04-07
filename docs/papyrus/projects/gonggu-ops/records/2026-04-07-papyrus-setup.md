---
date: 2026-04-07
project: gonggu-ops
slug: papyrus-setup
duration_min: ~20
tokens_in:
tokens_out:
status: done
---

# Papyrus 문서 시스템 초기 구축

## 지시사항
- PARA + Obsidian 기반 Second Brain 시스템 "Papyrus"를 프로젝트 내부에 구성.
- 작업보고서(Record)는 작업 종료 시 자동 생성되도록 할 것.
- PARA(Projects/Areas/Resources/Archives)를 모두 사용.

## 작업내용
- `docs/papyrus/` 하위에 PARA 4개 디렉토리 생성
  - `projects/gonggu-ops/` 에 Architecture.md, _knowledge.md, records/, prompts/ 배치
  - `areas/`, `resources/`, `archives/` README 추가
- 템플릿 3종 작성: `templates/record.md`, `architecture.md`, `knowledge.md`
- 최상위 진입점 `docs/papyrus/INDEX.md` 작성
- 프로젝트 `CLAUDE.md` 신규 작성 — 세션 시작 시 읽을 문서, 종료 전 Record 작성 의무 명시
- Stop hook 구현
  - `.claude/settings.json` 에 Stop hook 등록
  - `.claude/hooks/papyrus-record-check.sh` — 오늘 자 record 없으면 `exit 2`로 종료 차단

## 결과
- 디렉토리/템플릿/훅 모두 생성 완료
- Stop hook 정상 동작 확인 (이 Record가 없을 때 차단 메시지 출력됨)
- 변경/추가된 주요 파일:
  - `CLAUDE.md`
  - `.claude/settings.json`, `.claude/hooks/papyrus-record-check.sh`
  - `docs/papyrus/**`

### 추가 작업 — 멀티 에이전트 자동 사이클 시스템 구축
- `docs/papyrus/backlog.md` 신설 — P0~P3 우선순위 큐. 입금 자동 매칭, 정산완료 워크플로우, LLM 파서 등 후속 작업 등록
- `.claude/agents/` 5종 신설:
  - `planner.md` — backlog + Architecture/_knowledge/lessons 읽고 작업 1개 선정 + 설계 산출 (코드 미터치)
  - `implementer.md` — 설계대로 코드 작성, tsc/build 통과까지. 관행 위반 금지(서버 컴포넌트 onClick, Buffer 캐스팅 등)
  - `tester.md` — 순수 함수/서비스 단위 테스트 작성, DB 모킹 금지
  - `reviewer.md` — git diff 검토, 회고 + lesson 후보 + 후속 작업 제안
  - `doc-keeper.md` — Record/_knowledge/Architecture/backlog/lesson candidate 갱신, 코드 미터치
- `.claude/commands/auto-cycle.md` 신설 — 6단계 오케스트레이션. 게이트 2개(작업 선정 후 / 커밋 전), 1단계 1회 재시도만 허용, 사이클당 1작업
- `CLAUDE.md` 에 자동 사이클 섹션 추가

### 추가 작업 — 파서 분류 통계 대시보드 (우선순위 5)
- 신규: `src/app/chat/stats/page.tsx` (서버 컴포넌트)
  - 요약: 누적 메시지, 파싱 시도, 평균 confidence, 저신뢰(<0.6) 건수
  - intentType 분포 (ORDER/CHANGE/CANCEL/PAYMENT/INQUIRY/CHAT/UNKNOWN) — 건수/비율/평균 confidence/막대
  - confidence 히스토그램 (5구간 0.0~1.0)
  - 검수 진행 상황 (PENDING/APPROVED/MODIFIED/REJECTED)
  - 파서 버전별 카운트 (`groupBy parserVersion`)
  - 최근 업로드 10건 (캠페인/상태/메시지수)
- `src/components/layout/sidebar.tsx` 에 "파서 통계" 메뉴 추가
- 검증: tsc OK, build 성공 (`/chat/stats` 등록), 테스트 24/24 유지
- `docs/roadmap.md` Phase 0 "분류 통계 대시보드" 체크

### 추가 작업 — 캠페인 정산 리포트 구현 (우선순위 4)
- 신규:
  - `src/lib/services/settlement.service.ts` — `getCampaignSettlement(campaignId)` 단일 함수로 캠페인 + 주문 + 결제 전체 로드 후 요약/방법별/상태별/상품별/고객별 5종 집계 반환
    - PAID_STATES 정의 + 누적 confirmed 결제액 기반 회수율
  - `src/app/campaigns/[id]/settlement/page.tsx` — 서버 컴포넌트. 요약(8지표), 결제 방법별, 상태별, 상품별, 고객별 명세 테이블 5개 섹션. 합계 행 포함.
  - `src/app/campaigns/[id]/settlement/print-button.tsx` — `"use client"` 인쇄 버튼 (서버 컴포넌트에 onClick 못 박으므로 분리)
- `src/app/campaigns/[id]/page.tsx` 헤더에 "정산 리포트" 버튼 추가
- 검증: tsc OK, build 성공 (`/campaigns/[id]/settlement` 라우트 등록), 테스트 24/24 통과 유지
- 함정 발견 → `_knowledge.md` 에 기록: 서버 컴포넌트에 onClick 직접 넣으면 빌드 실패 → 클라이언트 컴포넌트 분리
- `docs/roadmap.md` Phase 2 "캠페인 정산 리포트" 체크

### 추가 작업 — 입금 확인 워크플로우 구현 (우선순위 3)
- 신규 파일:
  - `src/lib/services/payment.service.ts` — `confirmPayment`, `cancelPayment`, `getUnpaidOrders`
    - 단일 트랜잭션으로 Payment 생성 + (DEPOSIT인 경우) DepositLedger 차감 + customer.depositBalance 갱신 + Order 자동 PAID 전이 + OrderStatusHistory 기록
    - 누적 confirmed 결제액 ≥ totalAmount 일 때만 PAID 전이 (이미 PAID 이상이면 유지)
  - `src/app/api/payments/route.ts` — GET(미입금 목록) / POST(확인) / DELETE(취소). zod 입력 검증.
  - `src/app/payments/page.tsx` — 미입금 주문 표 + 모달 입력 (방법/금액/메모). 잔액 자동 채움, 예치금 잔액 표시.
- `src/components/layout/sidebar.tsx` 에 "입금 확인" 메뉴 추가
- 검증: tsc OK, vitest 24/24 통과, build 성공 (`/api/payments`, `/payments` 라우트 등록 확인)
- `docs/roadmap.md` Phase 2 "입금 확인 워크플로우" 체크

### 추가 작업 — 빌드 픽스 + 캠페인 상세 대시보드 구현 (우선순위 1, 2)
- **빌드 픽스**: `src/app/api/import-export/route.ts:302` 에서 `Buffer` → `new Uint8Array(buffer)` 로 캐스팅. `npx tsc --noEmit` 통과, `npm run build` 성공.
- **캠페인 상세 대시보드**: `src/app/campaigns/[id]/page.tsx` 신규 작성 (서버 컴포넌트)
  - 요약 카드 4개: 총 주문 / 참여 고객 / 총 매출(취소제외) / 미입금 잔액
  - 주문 상태별 분포 (badge + 바 차트)
  - 입금 현황 (주문 상태 기반 paid/unpaid + 확인된 Payment 합계)
  - 상품별 집계 (수량 + 매출, 합계 행 포함)
  - 주문 목록 테이블 (주문번호/고객/상품/금액/상태/날짜)
  - 미존재 시 `notFound()` 처리
- `src/app/campaigns/page.tsx` 목록의 캠페인 제목을 `/campaigns/[id]` 링크로 연결
- 검증: tsc OK, vitest 24/24 통과, build 성공 (`/campaigns/[id]` 동적 라우트 등록 확인)
- `docs/roadmap.md` Phase 1 "기본 대시보드" 체크 처리

### 추가 작업 — 프로젝트 현황 파악 (옵션 A 실행)
- 의도: 로드맵과 실제 코드 상태가 어긋나 있어, 다음 작업 결정 전 정합성을 맞춤
- 검증: `npm run test:run` (24/24 통과), `npx tsc --noEmit` (에러 1건), `npm run build` (실패), 파일 트리 + Prisma 스키마 정독
- 발견:
  - **Phase 0~2가 코드상으론 거의 다 구현** (캠페인/상품/주문/검수큐/예치금/엑셀 모두 존재)
  - 빌드 차단 TS 에러 1건: `api/import-export/route.ts:302` (Buffer → BodyInit)
  - 미구현: 분류 통계 대시보드, 캠페인 대시보드, 입금 확인 UI, 정산 리포트
- 산출물:
  - `docs/papyrus/projects/gonggu-ops/status-report-2026-04-07.md` (현황 + 갭 + 우선순위)
  - `docs/roadmap.md` 체크박스를 실측대로 갱신
  - `_knowledge.md` 에 함정 + 자주 쓰는 명령 보강
  - `Architecture.md` 본문을 실제 디렉토리/모델/설계결정으로 채움
- 권장 다음 작업 (우선순위): ① 빌드 픽스(TS에러 1줄) → ② 캠페인 대시보드 → ③ 입금 확인 워크플로우 UI → ④ 정산 리포트

### 추가 작업 — Feedback Loop (Lessons) 시스템 구축
- `docs/papyrus/lessons/` 신설: candidate / active / promoted / archived 4단계 + INDEX.md
- `docs/papyrus/templates/lesson.md` 템플릿 추가 (id, hit_count, severity, source_records 등 frontmatter)
- 슬래시 커맨드 2종: `.claude/commands/lesson.md` (즉시 기록), `.claude/commands/retro.md` (회고 집계·승격·INDEX 갱신)
- 승격 규칙: candidate→active(hit≥2), active→promoted(hit≥5 또는 severity:high), 90일 미발생→archived
- 주입 방식: hook 없이 CLAUDE.md 지침으로 세션 시작 시 `lessons/active/` 전부 읽도록 명시 (선택지 C)
- `CLAUDE.md` 와 `docs/papyrus/INDEX.md` 에 lessons 진입 단계 추가

### 추가 작업 — 신규 프로젝트용 셋업 가이드 작성
- `/home/segon/workspace/workspace-notes/papyrus-setup.md` 생성
- 새 프로젝트에서 한 줄 프롬프트로 Papyrus를 부트스트랩할 수 있도록 모든 파일 내용(CLAUDE.md, settings.json, hook, INDEX, 템플릿 3종, PARA README)을 코드블록으로 포함
- 체크리스트, 운영 팁, 참고 사례(gonggu-ops 경로) 포함

## 추후 작업 추천
- [ ] 기존 `docs/architecture.md`, `requirements.md`, `domain-model.md`, `roadmap.md` 내용을 `papyrus/projects/gonggu-ops/Architecture.md` 로 통합·정리
- [ ] `_knowledge.md` 를 실제 코드/관행 기반으로 채우기 (도메인 용어, 함정 등)
- [ ] Areas에 `code-quality.md`, `ops.md`, `security.md` 초안 작성
- [ ] `/papyrus-retro` 슬래시 커맨드 — 최근 Record들의 회고 섹션을 모아 지침 자동 갱신
- [ ] Record에 토큰/시간 통계를 자동 기입하는 방법 연구 (Stop hook 입력 transcript 활용)
- [ ] 글로벌 `~/.claude/CLAUDE.md` 에 Papyrus 컨벤션 일반화 검토
- [ ] `workspace-notes/papyrus-setup.md` 를 실제 신규 프로젝트에 적용해 보고 부족한 점 보완
- [ ] Feedback Loop 검증 후 `workspace-notes/papyrus-setup.md` 에 lessons 시스템 + 슬래시 커맨드 추가
- [ ] 첫 lesson을 실제 사용자 지적에서 만들어 `/lesson` 동작 검증
- [ ] 1~2주 운영 후 `/retro` 실행해 승격 흐름 검증

## 회고
**잘한 점**
- 사용자의 3가지 결정(위치/자동화/PARA 범위)을 먼저 확인하고 진행하여 재작업 없음
- Stop hook을 `exit 2` 차단 방식으로 구현해 "권고"가 아니라 "강제"가 되도록 함 — Papyrus의 핵심 가치(기록 누락 방지)에 부합

**못한 점 / 개선할 점**
- Record 자동 채움(토큰/시간 통계)까지는 구현하지 못함 — 현재는 AI가 수기로 채워야 함
- 기존 `docs/*.md` 문서들을 Papyrus 구조로 이전하지 않고 링크만 걸어둠 → 이중 관리 위험

## 통계
- 소요 시간: 약 20분
- 토큰(in/out): 미측정

## 관련 문서
- [../Architecture.md](../Architecture.md)
- [../_knowledge.md](../_knowledge.md)
- [../../../INDEX.md](../../../INDEX.md)
- [../../../../../CLAUDE.md](../../../../../CLAUDE.md)
