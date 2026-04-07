---
id: L-0002
created: 2026-04-07
last_seen: 2026-04-07
hit_count: 2
status: candidate
severity: medium
tags: [api, errors, dry]
source_records: [2026-04-07-campaign-status-transition, 2026-04-07-settled-lock-guards]
promotion_candidate: true
---

# 도메인 에러 → HTTP 응답 매핑은 공통 toApiError 유틸로 추출

**Why:** 캠페인 상태 전이 작업에서 `CampaignTransitionError`, `OrderCreationBlockedError` 등을 여러 route 핸들러(`/api/campaigns/[id]/status`, `/api/orders`, `/api/review`) 에서 개별 try/catch 로 400/404/409 매핑. 동일 패턴이 라우트마다 반복되고 누락 시 일관성 깨진다.

**How to apply:** `src/lib/api/errors.ts` 에 `toApiError(err)` 를 두고 각 route 핸들러는 `catch (e) { return toApiError(e) }` 한 줄로 끝낸다. 새 도메인 에러 타입은 이 매퍼에만 등록.

**나쁜 예 → 좋은 예**
- 나쁨: 라우트마다 `if (e instanceof CampaignTransitionError) return NextResponse.json(..., {status: 409})`
- 좋음: `toApiError(e)` 단일 호출

**Hits**
- 2026-04-07 (campaign-status-transition): `CampaignTransitionError`/`OrderCreationBlockedError` 매핑 3개 라우트 중복
- 2026-04-07 (settled-lock-guards): `CampaignLockedError → 409` 매핑이 6개 라우트(`orders`, `orders/[id]`, `payments`, `deposits`, `review`)에 동일하게 반복. hit_count >= 2 → promoted 승격 검토
