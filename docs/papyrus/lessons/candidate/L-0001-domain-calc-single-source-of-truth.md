---
id: L-0001
created: 2026-04-07
last_seen: 2026-04-07
hit_count: 1
status: candidate
severity: medium
tags: [architecture, sot, duplication]
source_records: [2026-04-07-campaign-status-transition]
---

# 동일 도메인 계산은 서버 SoT 함수를 import 해 재사용하고 페이지에서 재구현 금지

**Why:** 캠페인 상태 전이 작업에서 `campaign.service.ts` 의 `computeUnpaid` (CONFIRMED Payment 기준) 와 `campaigns/[id]/page.tsx` 의 `unpaidRevenue` 휴리스틱이 서로 다른 결과를 낼 수 있는 상태로 공존. SoT 중복은 상태 머신 판정과 UI 표시 불일치로 이어진다.

**How to apply:** 도메인 계산 함수를 작성할 때 서버 서비스 레이어에 한 번만 두고, 페이지 컴포넌트는 반드시 그 함수를 import 해서 사용한다. 같은 계산을 "UI 용" 이라는 이유로 재작성하지 않는다.

**나쁜 예 → 좋은 예**
- 나쁨: page.tsx 에서 `orders.filter(o => o.status !== 'PAID').reduce(...)` 로 미수금 재계산
- 좋음: `import { computeUnpaid } from '@/lib/services/campaign.service'` 후 호출
