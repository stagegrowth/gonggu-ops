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
