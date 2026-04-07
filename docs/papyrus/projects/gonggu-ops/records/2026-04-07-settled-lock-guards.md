---
date: 2026-04-07
project: gonggu-ops
slug: settled-lock-guards
duration_min:
tokens_in:
tokens_out:
status: done
---

# SETTLED 캠페인 전체 잠금 가드 + campaigns/[id] computeUnpaid SoT 교체

## 지시사항
> 결제/입금/주문변경 경로에 SETTLED 잠금 가드를 전면 적용하고, `campaigns/[id]/page.tsx` 의 `unpaidRevenue` 휴리스틱을 서버 SoT(`computeUnpaid`) 로 교체.

## 작업내용
- `campaign.service.ts`: `isCampaignLocked`, `CampaignLockedError`, `assertCampaignMutable` 추가
- `order.service.ts`: `updateOrderStatus` 에 가드
- `payment.service.ts`: `confirmPayment`/`cancelPayment` 에 가드 (+ campaign include)
- `deposit.service.ts`: `addDeposit`/`withdrawDeposit`/`refundDeposit` 에 orderId 있을 때 가드
- 라우트 HTTP 매핑 (CampaignLockedError → 409):
  - `api/orders/route.ts`, `api/orders/[id]/route.ts`
  - `api/payments/route.ts`
  - `api/deposits/route.ts`
  - `api/review/route.ts`
- `campaigns/[id]/page.tsx`: `unpaidRevenue` 로컬 계산 제거 → `computeUnpaid` import 사용
- `campaign.service.test.ts`: +8 케이스 (33 total)

## 결과
- tsc / build / vitest 57/57 통과
- SETTLED 캠페인의 주문·결제·예치금 변경 시 일관적으로 409 응답
- `campaigns/[id]` 페이지 미수금이 상태 머신 판정과 동일 값 보장

## 추후 작업 추천
- [ ] [P1] `settlement.service.ts` `unpaidRevenue` → `computeUnpaid` 교체 (SoT 잔여)
- [ ] [P1] `orders` DELETE 를 `deleteOrder` service 로 감싸고 가드 (prisma 직접 사용 우회 방지)
- [ ] [P2] `lib/api/errors.ts` `mapDomainError` 헬퍼 추출 (6개 라우트 중복 제거)
- [ ] [P2] `deposit.assertOrderCampaignMutable`: order 미존재 시 명시적 throw (silent skip 제거)
- [ ] [P2] `orders` PATCH 선조회 가드 제거 → service 단일 가드 (race window)
- [ ] [P3] `review/route` 도메인 에러 우선순위/메시지 명세
- [ ] [P3] L-0001/L-0002 hit_count 반영 + promoted 승격 검토

## 회고
**잘한 점**
- 단일 진입점(서비스 레이어) 가드로 여러 라우트를 한 번에 커버
- `computeUnpaid` SoT 교체로 L-0001 실제 적용
- 테스트 +8 케이스로 가드 회귀 방지

**못한 점 / 개선할 점**
- 라우트별 try/catch 직렬화가 또 6곳 중복 — L-0002 매퍼 추출을 이번 사이클에 같이 했어야
- deposit 가드가 order 미존재 시 silent skip 이라 의미가 모호
- orders DELETE 경로가 여전히 prisma 직접 사용으로 service 가드를 우회할 수 있음 → 신규 lesson L-0004

## 통계
- 소요 시간:
- 토큰(in/out):

## 관련 문서
- Architecture: [../Architecture.md](../Architecture.md)
- Knowledge: [../_knowledge.md](../_knowledge.md)
- 이전 Record: [2026-04-07-campaign-status-transition.md](./2026-04-07-campaign-status-transition.md)
