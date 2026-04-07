---
type: status-report
date: 2026-04-07
---

# 현황 보고서 — 2026-04-07

> 로드맵과 실제 코드 상태가 어긋나 있어 작성. 이후 Architecture/_knowledge에 흡수 예정.

## 한 줄 요약
**Phase 0~2가 코드상으론 거의 다 구현되어 있음.** 로드맵 체크박스가 모두 비어 있는 것과 정반대 상태. 빌드를 막는 TS 에러 1건 외에는 테스트 24개 모두 통과.

## 검증 방법
- `npm run test:run` → **24/24 통과** (kakao-chat.parser 7건, rule-based.parser 17건)
- `npx tsc --noEmit` → **에러 1건** (`src/app/api/import-export/route.ts:302`)
- `npm run build` → **실패** (위 동일 에러로 차단)
- 파일 트리 + Prisma 스키마 정독

## 구현 현황 (실측)

### Prisma 모델 (전부 존재)
Customer, ChatAlias, Campaign, Product, ProductOption, Order, OrderItem, OrderStatusHistory, Payment, DepositLedger, ChatUpload, ChatMessage, ParsedIntent, ReviewTask
→ Phase 0~2의 데이터 모델 전부 존재.

### API 라우트
- `api/campaigns` — 캠페인 CRUD
- `api/customers` — 고객 CRUD
- `api/orders`, `api/orders/[id]` — 주문 CRUD/상태 전이
- `api/chat` — 카카오톡 업로드 + 파싱
- `api/review` — 검수 큐
- `api/deposits` — 예치금 원장
- `api/import-export` — 엑셀 import/export ⚠️ 빌드 실패 원인

### 페이지
campaigns, customers, orders, deposits, chat/upload, chat/review, import-export, layout(sidebar 포함)

### 파서 (Phase 0)
- `lib/parser/types.ts` — 파서 인터페이스 추상화
- `lib/parser/kakao-chat.parser.ts` — 카톡 백업 포맷 분리 (테스트 7개 통과)
- `lib/parser/rule-based.parser.ts` — 규칙 기반 의도 추출 (테스트 17개 통과)
- `lib/parser/index.ts` — `PARSER_TYPE` 분기 추정

### 서비스 레이어
chat.service, order.service, deposit.service, lib/utils/excel.ts

## 로드맵 vs 실제 (체크박스 보정안)

### Phase 0
- [x] 카카오톡 백업본 업로드 (`/chat/upload`, `api/chat`)
- [x] 메시지 분리 파서 (kakao-chat.parser + 7테스트)
- [x] 자동 분류 규칙 v1 (rule-based.parser + 17테스트)
- [ ] 분류 통계 대시보드 — 미확인
- [x] 라벨링 UI (`/chat/review`)
- [ ] 주요 패턴 100+건 라벨링 — **운영 데이터 필요, 코드와 무관**
- [ ] 파서 규칙 v1 확정 — 라벨링 결과에 종속

### Phase 1
- [x] 캠페인 CRUD
- [x] 상품/옵션 관리 (스키마 + API)
- [x] 고객 관리 + 카톡 닉네임 매핑 (ChatAlias)
- [x] 대화 업로드 → 주문 파싱
- [x] 검수 큐
- [x] 주문 생성/상태 전이 (OrderStatusHistory)
- [x] 수동 주문 등록 — orders API에 포함된 것으로 보임
- [ ] 기본 대시보드 — 미확인

### Phase 2
- [x] 예치금 원장 (DepositLedger + service + page)
- [x] 주문-결제 연결 (Payment 모델)
- [ ] 입금 확인 워크플로우 — Payment.status 존재, UI 확인 필요
- [ ] 캠페인 정산 리포트 — 미확인
- [x] 엑셀 Import/Export (`api/import-export`, `lib/utils/excel.ts`) ⚠️ TS 에러
- [ ] 입금 자동 매칭 — 미확인 (선택 사항)

### Phase 3
- 전부 미착수 (LLM 파서, 웹 주문 폼 등)

## 주요 갭 (실제 작업해야 할 것)

### 🔴 즉시 차단 (Blockers)
1. **`api/import-export/route.ts:302` TS 에러** — `Buffer<ArrayBufferLike>` → `BodyInit` 타입 불일치. 빌드 실패.

### 🟡 로드맵 미완 (코드 작업 필요)
2. **분류 통계 대시보드** (Phase 0)
3. **기본 캠페인 대시보드** (Phase 1)
4. **입금 확인 워크플로우 UI** (Phase 2) — 백엔드 모델은 있음
5. **캠페인 정산 리포트** (Phase 2)

### 🟢 로드맵 미완 (운영 데이터/판단 필요, 코드와 무관)
- 100+건 라벨링, 파서 규칙 v1 확정 — 실제 카톡 백업본을 돌려봐야 진척

### ⚪ Phase 3
- 사용자가 우선순위 결정 필요. MVP가 실제 운영 가능 수준에 가까우므로 Phase 3보다 위 🟡 갭을 먼저 메우는 게 합리적.

## 권장 다음 작업 (우선순위)

1. **🔴 빌드 픽스** — TS 에러 1줄. `Buffer` → `Uint8Array` 캐스팅 또는 `new Response(buffer as any)` 회피가 아닌 정공법으로. 5분 작업.
2. **🟡 캠페인 대시보드** — 운영자가 "지금 어떻게 굴러가고 있는지" 보는 핵심 화면. 백엔드 다 있고 집계 + 표시만 추가하면 됨.
3. **🟡 입금 확인 워크플로우** — 사용자가 카톡으로 가장 많이 하는 수작업이 입금 확인. UI 1개로 큰 가치.
4. **🟡 정산 리포트** — 캠페인 종료 시 필요. 2~3 후순위.
5. 그 다음에야 Phase 3 또는 라벨링 작업.

## 문서 정리 후속 작업
- [ ] `docs/roadmap.md` 체크박스를 위 표대로 갱신
- [ ] `_knowledge.md` 에 "이미 구현된 것 / 검증되지 않은 것" 메모
- [ ] `Architecture.md` 를 실제 디렉토리 구조 + 모듈 책임으로 채우기 (현재는 외부 링크만)

## 미확인 항목 (다음 세션에서 빠르게 확인 가능)
- `src/app/page.tsx` — 메인 진입점에 무엇이 있는지
- 각 페이지의 실제 동작 (UI 렌더링은 되는지, 빈 상태인지)
- seed 데이터 내용
