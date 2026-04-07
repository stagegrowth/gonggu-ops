---
id: L-0003
created: 2026-04-07
last_seen: 2026-04-07
hit_count: 1
status: candidate
severity: medium
tags: [audit, state-machine, compliance]
source_records: [2026-04-07-campaign-status-transition]
---

# 상태 전이(특히 잠김 해제/강제 전이)는 audit row 를 남겨라

**Why:** 캠페인 `DRAFT/ACTIVE/CLOSED/SETTLED` 전이를 구현하면서 force 경로(잠김 상태 강제 해제)를 열었으나 누가/언제/어떤 사유로 전이했는지 기록이 없다. 정산 완료 후 SETTLED 를 되돌리는 등 민감 작업이 추적 불가 상태로 가능해진다.

**How to apply:** 상태 머신을 가진 엔티티에는 `{Entity}StatusEvent` 테이블(from/to/reason/actor/force/createdAt) 을 두고 `transition*` 서비스 함수가 트랜잭션 내에서 row 를 쓴다. 모델 추가 시 Prisma schema + 서비스 함수 + 테스트를 한 번에.

**나쁜 예 → 좋은 예**
- 나쁨: `campaign.update({ status })` 만 수행
- 좋음: 트랜잭션으로 update + `campaignStatusEvent.create({ from, to, force, reason, actorId })`
