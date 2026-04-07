---
id: L-0004
created: 2026-04-07
last_seen: 2026-04-07
hit_count: 1
status: candidate
severity: high
tags: [architecture, guard, service-layer, prisma]
source_records: [2026-04-07-settled-lock-guards]
---

# 라우트 핸들러가 Prisma 를 직접 호출하면 service 레이어 가드가 우회된다

**Why:** SETTLED 잠금 가드를 `order/payment/deposit` service 에 응집해 단일 진입점으로 넣었지만, `api/orders/[id]` DELETE 경로처럼 라우트 핸들러가 `prisma.order.delete(...)` 를 직접 호출하면 service 함수의 `assertCampaignMutable` 을 통과하지 않는다. 결과적으로 SETTLED 캠페인의 주문을 여전히 삭제할 수 있다. 같은 함정이 `orders` PATCH 에서는 service 가드 외에 선조회 가드를 이중으로 둬 race window 를 만들었다.

**How to apply:**
- 도메인 객체의 모든 쓰기 작업은 service 함수를 통과해야 한다. 라우트는 입력 검증 + service 호출 + 응답 직렬화만.
- 새 라우트 핸들러에서 `prisma.<model>.(create|update|delete)` 가 직접 보이면 즉시 service 함수로 감싼다.
- 선조회 가드 + service 가드 이중 구조는 race window 가 생기므로 service 단일 가드만 남긴다.
- grep 체크리스트: `prisma\.(order|payment|depositLedger|campaign)\.(create|update|delete)` 가 `src/app/api/` 하위에 매치되면 안 된다.

**나쁜 예 → 좋은 예**
- 나쁨: `api/orders/[id]/route.ts` 의 `DELETE` 에서 `await prisma.order.delete({ where: { id } })`
- 좋음: `order.service.deleteOrder(id)` — 내부에서 `assertCampaignMutable` 호출 후 트랜잭션으로 삭제
