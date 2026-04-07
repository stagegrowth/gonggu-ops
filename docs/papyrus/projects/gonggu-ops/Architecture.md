---
type: architecture
project: gonggu-ops
---

# gonggu-ops (GongguMate) Architecture

> 이 문서만 보고도 동일한 시스템을 다시 만들 수 있어야 한다.
> 상세 도메인 문서는 `docs/*.md` 참조 (architecture/requirements/domain-model/use-cases/roadmap).

## 1. 목적
카카오톡으로 공동구매를 운영하는 비개발자 사장님이 주문 수집 / 입금 확인 / 예치금 / 정산을 수작업 엑셀로 처리하는 부담을 자동화한다.

## 2. 핵심 흐름
```
카톡 백업 업로드 → 메시지 분리(파서) → 의도 추출(규칙/LLM) → 검수 큐 → 주문 생성
                                                                 ↓
                                                       결제/예치금/정산 → 엑셀
```

## 3. 기술 스택
- **Next.js 15** (App Router) + **React 19** + **TypeScript 5.7**
- **Prisma 6** + **SQLite** (MVP), 추후 PostgreSQL 이주 가능
- **Tailwind 3** + **SWR**
- **Zod** 입력 검증
- **xlsx** 엑셀 import/export
- **Vitest** 단위 테스트

## 4. 디렉토리 구조
```
src/
├── app/
│   ├── page.tsx                  # 메인
│   ├── layout.tsx                # 전체 레이아웃 (sidebar)
│   ├── campaigns/page.tsx        # 캠페인 관리
│   ├── customers/page.tsx        # 고객 관리
│   ├── orders/page.tsx           # 주문 관리
│   ├── deposits/page.tsx         # 예치금
│   ├── chat/upload/page.tsx      # 카톡 업로드
│   ├── chat/review/page.tsx      # 검수 큐
│   ├── import-export/page.tsx    # 엑셀
│   └── api/
│       ├── campaigns/            # [id]/status PATCH = 상태 전이

│       ├── customers/
│       ├── orders/[id]/
│       ├── chat/
│       ├── review/
│       ├── deposits/
│       └── import-export/
├── components/layout/sidebar.tsx
├── lib/
│   ├── db.ts                     # Prisma client singleton
│   ├── parser/
│   │   ├── types.ts              # 파서 인터페이스
│   │   ├── kakao-chat.parser.ts  # 카톡 백업 → 메시지 분리
│   │   ├── rule-based.parser.ts  # 메시지 → 의도 추출
│   │   ├── index.ts              # PARSER_TYPE 분기
│   │   └── __tests__/
│   ├── services/
│   │   ├── chat.service.ts
│   │   ├── order.service.ts
│   │   ├── deposit.service.ts
│   │   └── campaign.service.ts   # 상태 머신, computeUnpaid, transitionCampaignStatus
│   └── utils/excel.ts
prisma/
├── schema.prisma
└── seed.ts
```

## 5. 데이터 모델 (요약)
- **Customer / ChatAlias** — 고객, 카톡 닉네임 매핑
- **Campaign / Product / ProductOption** — 캠페인과 상품
- **Order / OrderItem / OrderStatusHistory** — 주문 + 상태 이력
- **Payment / DepositLedger** — 결제와 예치금 원장 (잔액 추적)
- **ChatUpload / ChatMessage / ParsedIntent / ReviewTask** — 파싱 파이프라인

상세는 `prisma/schema.prisma` 또는 `docs/domain-model.md`.

## 6. 핵심 설계 결정
- **파서 인터페이스 추상화** — `PARSER_TYPE` 환경변수로 rule / llm 전환. Phase 3에서 LLM 도입 예정.
- **검수 큐 패턴** — 자동 파싱 결과를 곧바로 주문화하지 않고 `ParsedIntent → ReviewTask → Order`. 운영자 신뢰 확보 + 학습 데이터 축적.
- **DepositLedger 잔액 동시 기록** — 각 ledger row가 변동 후 `balance` 를 가지고 있어 잔액 재계산 없이 조회 가능. 정합성은 트랜잭션으로 보장 필요.
- **MANUAL/CHAT_PARSE/WEB source 구분** — 주문 origin 추적 → 향후 Phase 3 웹 주문 채널 도입 시 통합 운영.
- **캠페인 상태 머신** — `DRAFT/ACTIVE/CLOSED/SETTLED` 4값. `campaign.service.ts` 에 전이 규칙(`canTransition`), 미수금 계산(`computeUnpaid`, CONFIRMED Payment 기준), 주문 생성 차단 판정(`isOrderCreationBlocked`), SETTLED 잠금 판정(`isCampaignLocked` / `assertCampaignMutable` / `CampaignLockedError`) 을 응집. `createOrder` 외에도 `updateOrderStatus`, `confirmPayment`/`cancelPayment`, `addDeposit`/`withdrawDeposit`/`refundDeposit`(orderId 있을 때) 에서 서비스 단일 가드로 SETTLED 캠페인 변경을 차단 → `/api/orders`, `/api/orders/[id]`, `/api/payments`, `/api/deposits`, `/api/review` 모두 자동 409 응답. 전이 API: `PATCH /api/campaigns/[id]/status` (400/404/409). `campaigns/[id]/page.tsx` 는 `computeUnpaid` 를 import 해 SoT 로 사용.

## 7. 실행
```bash
npm install
npm run db:push && npm run db:seed
npm run dev
```

## 8. 알려진 한계 / 향후 과제
- 빌드 차단 TS 에러 1건 (`api/import-export/route.ts:302`)
- 분류 통계 / 캠페인 대시보드 / 정산 리포트 미구현
- LLM 파서 미도입 (Phase 3)
- 멀티 사용자/권한 없음 (단일 사장님 가정)
- SQLite 동시성 한계 (운영 확장 시 PostgreSQL로 이주)

## 9. 참고 문서
- [../../../architecture.md](../../../architecture.md)
- [../../../requirements.md](../../../requirements.md)
- [../../../domain-model.md](../../../domain-model.md)
- [../../../roadmap.md](../../../roadmap.md)
- [../../../use-cases.md](../../../use-cases.md)
- [status-report-2026-04-07.md](status-report-2026-04-07.md)
