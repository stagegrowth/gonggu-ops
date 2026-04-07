# Backlog

> 우선순위 큐. planner 에이전트의 입력.
> 형식: `- [ ] [P{우선순위}] <제목> — <한 줄 설명>`
> P0=긴급/차단, P1=다음 사이클 후보, P2=중기, P3=장기/Phase 3

## 진행 후보 (다음 사이클부터 골라감)

### P1
- [ ] [P1] 입금 자동 매칭 — 입금 내역(엑셀) 업로드 → 미입금 주문에 자동 매칭 후 검수 큐
- [ ] [P1] 검수 큐 일괄 처리 — 동일 패턴 다건 한번에 승인
- [ ] [P1] settlement.service.ts unpaidRevenue → computeUnpaid 교체 — SoT 잔여분
- [ ] [P1] orders DELETE 를 deleteOrder service 로 감싸고 SETTLED 가드 — 현재 prisma 직접 사용 우회 가능

### P2
- [ ] [P2] 캠페인 정산 리포트 엑셀 export — 현재는 인쇄만 가능
- [ ] [P2] 주문 상세 모달 — `/orders` 에서 주문 클릭 시 항목/이력/결제 보기
- [ ] [P2] 고객 상세 페이지 — 주문 이력/예치금 원장/별칭 통합
- [ ] [P2] 다중 상품 캠페인 — 캠페인 생성 폼에서 상품 여러 개 등록
- [ ] [P2] CampaignStatusEvent audit log 모델 — 전이 이력(특히 force) 기록
- [ ] [P2] transitionCampaignStatus 통합 테스트 — 실제 DB 트랜잭션 커버
- [ ] [P2] lib/api/errors.ts mapDomainError 매퍼 추출 — 도메인 에러 HTTP 매핑 중복 제거 (6개 라우트)
- [ ] [P2] deposit assertOrderCampaignMutable: order 미존재 시 명시적 throw — 현재 silent skip
- [ ] [P2] orders PATCH 선조회 가드 제거 → service 단일 가드 — race window 제거

### P3 (Phase 3 — 큰 의사결정 필요)
- [ ] [P3] LLM 파서 도입 — Claude API 호출, PARSER_TYPE=llm 분기
- [ ] [P3] 컨텍스트 기반 해석 — "저도요" 등 이전 메시지 참조
- [ ] [P3] 고객용 웹 주문 폼 — 모바일 최적화 + 캠페인별 링크
- [ ] [P3] 멀티 사용자/권한 — 단일 사장님 가정 해제
- [ ] [P3] 운영자 알림 — 알림톡 또는 이메일
- [ ] [P3] CLOSED→ACTIVE 재개 confirm UX + 에러 메시지 한/영 i18n 통일
- [ ] [P3] 캠페인 전이 force 권한 정책
- [ ] [P3] review/route 도메인 에러 우선순위/메시지 명세
- [ ] [P3] L-0001/L-0002 hit_count 반영 + promoted 승격 검토

## 진행 중

_(planner가 사이클 시작 시 옮긴다)_

## 완료

- [x] [P1] 캠페인 종료/정산완료 워크플로우 — DRAFT/ACTIVE/CLOSED/SETTLED 상태 전이 UI + 가드 → [record](projects/gonggu-ops/records/2026-04-07-campaign-status-transition.md)
- [x] [P1] campaigns/[id] page.tsx unpaidRevenue → computeUnpaid 교체 — 서버 SoT 일원화 → [record](projects/gonggu-ops/records/2026-04-07-settled-lock-guards.md)
- [x] [P1] 결제/입금/주문변경 경로 SETTLED 전체 잠금 가드 — order/payment/deposit 서비스 + 5개 라우트 409 매핑 → [record](projects/gonggu-ops/records/2026-04-07-settled-lock-guards.md)
