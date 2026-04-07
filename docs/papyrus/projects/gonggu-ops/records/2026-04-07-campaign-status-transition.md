---
date: 2026-04-07
project: gonggu-ops
slug: campaign-status-transition
duration_min:
tokens_in:
tokens_out:
status: done
---

# 캠페인 상태 전이 API + UI (DRAFT→ACTIVE→CLOSED→SETTLED)

## 지시사항
> 캠페인 종료/정산완료 워크플로우 구현. 상태 머신 4값(DRAFT/ACTIVE/CLOSED/SETTLED) 전이 API + UI + 가드 + 테스트.

## 작업내용
- `src/lib/services/campaign.service.ts` 신규: `CAMPAIGN_STATUSES`, `canTransition`, `computeUnpaid`, `isOrderCreationBlocked`, `transitionCampaignStatus`, `CampaignTransitionError`
- `src/app/api/campaigns/[id]/status/route.ts` 신규 PATCH 엔드포인트 (400/404/409 매핑)
- `src/app/campaigns/[id]/status-actions.tsx` 신규 `"use client"` 전이 버튼 컴포넌트
- `src/lib/services/__tests__/campaign.service.test.ts` 신규 25 케이스
- `src/lib/services/order.service.ts`: `createOrder` 에 `OrderCreationBlockedError` 가드 추가 (SETTLED 캠페인 차단)
- `src/app/api/orders/route.ts`, `src/app/api/review/route.ts`: OrderCreationBlockedError → 400 매핑
- `src/app/campaigns/[id]/page.tsx`: 상태 배지 + StatusActions 연결
- `src/app/campaigns/page.tsx`: CLOSED 상태 amber 색상

## 결과
- `npx tsc --noEmit` 통과
- `npm run build` 통과
- `npm run test:run` 49/49 통과 (신규 25 포함)
- 전이 매트릭스: DRAFT↔ACTIVE, ACTIVE↔CLOSED, CLOSED→SETTLED (unpaid=0 필수), SETTLED 잠금
- createOrder 단일 진입점 가드로 API + 검수 큐 모두 SETTLED 차단 커버

## 추후 작업 추천
- [ ] [P1] `page.tsx` 의 `unpaidRevenue` 휴리스틱을 서버 `computeUnpaid` 로 교체 (SoT 일원화)
- [ ] [P1] 결제/입금/주문변경 경로에 SETTLED 전체 잠금 가드 확장
- [ ] [P2] `CampaignStatusEvent` audit log 모델 도입 (force 포함 기록)
- [ ] [P2] `transitionCampaignStatus` 통합 테스트 (실제 DB 트랜잭션)
- [ ] [P2] `lib/api/errors.ts` `toApiError` 매퍼 추출 — 도메인 에러 HTTP 매핑 중복 제거
- [ ] [P3] CLOSED→ACTIVE 재개 confirm UX + 에러 메시지 한/영 i18n 통일
- [ ] [P3] force 전이 권한 정책

## 회고
**잘한 점**
- 상태 머신을 단일 서비스에 응집, 전이 가드/언페이드 계산/주문 차단 판정을 함수로 분리
- 테스트 전수 통과 + 에러 HTTP 매핑 일관성
- createOrder 단일 진입점 가드로 API·검수 큐 동시 커버

**못한 점 / 개선할 점**
- 동일 도메인 계산(`unpaid`)이 page.tsx 휴리스틱과 서버 함수로 중복 — SoT 위반
- audit log 누락 (특히 force 전이)
- 결제/입금 경로 SETTLED 가드 누락 (부분 커버리지)
- 에러 메시지 한/영 혼재

## 통계
- 신규 파일: 4 / 수정 파일: 5
- 테스트: 25 신규 (총 49 통과)
- 소요 시간:
- 토큰(in/out):

## 관련 문서
- Architecture: [../Architecture.md](../Architecture.md)
- Knowledge: [../_knowledge.md](../_knowledge.md)
- 이전 Record: [2026-04-07-papyrus-setup.md](2026-04-07-papyrus-setup.md)
