---
type: knowledge
project: gonggu-ops
---

# gonggu-ops Knowledge

## 도메인 용어
- **공동구매**: 사장님이 카카오톡 단톡방에서 모집하는 주문 형태
- **예치금**: 고객이 미리 입금해두고 차감해 나가는 잔액

## 관행 / 규칙
- 파서는 `PARSER_TYPE` 환경변수로 rule / llm 전환
- 사용자는 비개발자 → UI 단순성 최우선

## 함정
- **로드맵 ≠ 실제 코드 상태** (2026-04-07 발견). 작업 시작 전 반드시 status-report 확인하거나 직접 검증할 것. 최초 status report: `status-report-2026-04-07.md`
- `api/import-export/route.ts:302` 에 `Buffer` → `BodyInit` 타입 에러 — 빌드 차단 중. 현재 우선순위 1.
- `npx tsc --noEmit` 와 `npm run build` 가 에러를 잡지만 `npm run test:run` 은 통과 → 테스트만 보고 안심하면 안 됨.

## 자주 쓰는 명령
- `npm run dev` — 개발 서버
- `npm run test:run` — vitest 1회 실행 (현재 24/24 통과)
- `npx tsc --noEmit` — 타입 체크 (build보다 빠름)
- `npm run build` — 프로덕션 빌드 + 타입 체크
- `npm run db:push` / `db:seed` / `db:reset` / `db:studio`

## 관행 (추가)
- 서버 컴포넌트에 `onClick` 등 클라이언트 핸들러를 직접 넣으면 빌드 실패. 인쇄·모달 등 클라이언트 인터랙션은 작은 `"use client"` 컴포넌트로 분리해 import 한다 (예: `campaigns/[id]/settlement/print-button.tsx`).

## 도메인: 캠페인 상태 머신 (2026-04-07)
- 4값: `DRAFT / ACTIVE / CLOSED / SETTLED`
- 전이 매트릭스:
  - `DRAFT ↔ ACTIVE` (양방향)
  - `ACTIVE ↔ CLOSED` (양방향; CLOSED→ACTIVE 는 재개)
  - `CLOSED → SETTLED` (단방향, `computeUnpaid === 0` 필수)
  - `SETTLED` 은 종착 상태, 모든 전이 잠김 (force 예외 가능)
- `OrderCreationBlockedError` 는 `order.service.ts` 의 `createOrder` 단일 진입점에서 던진다 → `/api/orders` 직접 생성과 `/api/review` 승인 경로 둘 다 자동 커버.
- `computeUnpaid` 는 **CONFIRMED 상태 Payment 기준**으로 미수금을 계산한다. 주문 status (PAID 등) 기준 휴리스틱과 결과가 다를 수 있으므로 SETTLED 진입 판정에는 반드시 `computeUnpaid` 를 사용.
- 동일 도메인 계산은 서버 함수를 단일 SoT 로 두고 페이지 컴포넌트는 import 해서 사용 (중복 금지).

## 도메인: SETTLED 잠금 규칙 (2026-04-07)
- `SETTLED` 캠페인에서는 주문/결제/예치금 변경이 모두 불가. `campaign.service.ts` 의 `isCampaignLocked` + `assertCampaignMutable` 로 판정하고 위반 시 `CampaignLockedError` 를 던진다.
- 서비스 레이어 가드 진입점:
  - `order.service.updateOrderStatus`
  - `payment.service.confirmPayment` / `cancelPayment` (둘 다 campaign include)
  - `deposit.service.addDeposit` / `withdrawDeposit` / `refundDeposit` — **`orderId` 가 있을 때만** 캠페인을 역추적해 가드. orderId 없는 순수 예치금은 가드 대상이 아님(현재 silent skip, 추후 명시 throw 예정).
- API HTTP 매핑: `CampaignLockedError` → **409**. 적용 라우트: `/api/orders`, `/api/orders/[id]`, `/api/payments`, `/api/deposits`, `/api/review`.
- 주의: `orders` DELETE 는 아직 prisma 를 직접 쓰는 구간이 남아 service 가드를 우회할 위험 → `deleteOrder` service 래핑 TODO.
- `campaigns/[id]/page.tsx` 의 미수금은 **`computeUnpaid` 가 단일 SoT**. 페이지에서 `orders.filter(...)` 등 휴리스틱 재계산 금지.
