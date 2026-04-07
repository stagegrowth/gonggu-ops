# 시스템 아키텍처

## 아키텍처 개요

```
┌─────────────────────────────────────────────────────┐
│                    Next.js App                       │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────┐ │
│  │  Pages (UI)  │  │  API Routes  │  │  Server   │ │
│  │  - Dashboard │  │  - /api/chat │  │  Actions  │ │
│  │  - Orders    │  │  - /api/order│  │           │ │
│  │  - Customers │  │  - /api/...  │  │           │ │
│  │  - Review    │  │              │  │           │ │
│  │  - Campaign  │  │              │  │           │ │
│  │  - Import    │  │              │  │           │ │
│  └──────┬───────┘  └──────┬───────┘  └─────┬─────┘ │
│         │                 │                 │       │
│  ┌──────┴─────────────────┴─────────────────┴─────┐ │
│  │              Service Layer                      │ │
│  │  ┌───────────┐ ┌──────────┐ ┌───────────────┐  │ │
│  │  │ Chat      │ │ Order    │ │ Deposit       │  │ │
│  │  │ Service   │ │ Service  │ │ Service       │  │ │
│  │  ├───────────┤ ├──────────┤ ├───────────────┤  │ │
│  │  │ Parser    │ │ Campaign │ │ Import/Export │  │ │
│  │  │ Service   │ │ Service  │ │ Service       │  │ │
│  │  └───────────┘ └──────────┘ └───────────────┘  │ │
│  └─────────────────────┬───────────────────────────┘ │
│                        │                             │
│  ┌─────────────────────┴───────────────────────────┐ │
│  │              Parser Interface                    │ │
│  │  ┌──────────────┐  ┌──────────────────────────┐ │ │
│  │  │ Rule-Based   │  │ LLM Parser (future)      │ │ │
│  │  │ Mock Parser  │  │ - Claude API             │ │ │
│  │  │ (MVP)        │  │ - Custom prompts         │ │ │
│  │  └──────────────┘  └──────────────────────────┘ │ │
│  └─────────────────────────────────────────────────┘ │
│                        │                             │
│  ┌─────────────────────┴───────────────────────────┐ │
│  │              Prisma ORM                          │ │
│  └─────────────────────┬───────────────────────────┘ │
└────────────────────────┼─────────────────────────────┘
                         │
                  ┌──────┴──────┐
                  │   SQLite    │  → PostgreSQL (확장 시)
                  │   Database  │
                  └─────────────┘
```

## 기술 스택

| 영역 | 기술 | 선택 이유 |
|------|------|----------|
| **Framework** | Next.js 15 (App Router) | 프론트/백엔드 통합, Server Components로 성능 최적화 |
| **Language** | TypeScript | 도메인 모델 타입 안전성, 리팩토링 용이 |
| **ORM** | Prisma | 스키마 기반 DB 관리, 마이그레이션 자동화, SQLite→PostgreSQL 전환 용이 |
| **Database** | SQLite (MVP) → PostgreSQL | 설치 없이 바로 시작, 파일 기반으로 백업 간편 |
| **UI** | Tailwind CSS + shadcn/ui | 빠른 UI 구현, 일관된 디자인 시스템 |
| **State** | React Server Components + SWR | 서버 중심 렌더링, 필요 시 클라이언트 fetching |
| **File Parse** | xlsx (SheetJS) | 엑셀 파일 읽기/쓰기 |
| **AI (future)** | Anthropic Claude API | 한국어 대화 이해 능력, API 안정성 |
| **Test** | Vitest + Testing Library | 빠른 테스트 실행, Next.js 호환 |

## 모듈 구조

```
src/
├── app/                    # Next.js App Router
│   ├── page.tsx           # 대시보드 (홈)
│   ├── layout.tsx         # 공통 레이아웃
│   ├── chat/              # 대화 업로드/분석
│   │   ├── upload/        # 업로드 페이지
│   │   └── review/        # 검수 큐
│   ├── orders/            # 주문 관리
│   ├── customers/         # 고객 관리
│   ├── campaigns/         # 캠페인 관리
│   ├── deposits/          # 예치금 관리
│   ├── import-export/     # 엑셀 가져오기/내보내기
│   └── api/               # API Routes
│       ├── chat/          # 대화 관련 API
│       ├── orders/        # 주문 관련 API
│       ├── customers/     # 고객 관련 API
│       ├── campaigns/     # 캠페인 관련 API
│       ├── deposits/      # 예치금 관련 API
│       └── import-export/ # import/export API
├── lib/                   # 비즈니스 로직
│   ├── services/          # 서비스 레이어
│   │   ├── chat.service.ts
│   │   ├── order.service.ts
│   │   ├── customer.service.ts
│   │   ├── campaign.service.ts
│   │   ├── deposit.service.ts
│   │   └── import-export.service.ts
│   ├── parser/            # 대화 파싱 모듈
│   │   ├── types.ts       # 파서 인터페이스 정의
│   │   ├── kakao-chat.parser.ts  # 카카오톡 메시지 분리
│   │   ├── rule-based.parser.ts  # 규칙 기반 의도 파서
│   │   ├── llm.parser.ts         # LLM 기반 파서 (future)
│   │   └── index.ts              # 파서 팩토리
│   ├── db.ts              # Prisma 클라이언트
│   └── utils/             # 유틸리티
│       ├── excel.ts       # 엑셀 처리
│       └── format.ts      # 포맷팅
├── components/            # React 컴포넌트
│   ├── ui/                # 기본 UI 컴포넌트 (shadcn)
│   ├── chat/              # 대화 관련 컴포넌트
│   ├── order/             # 주문 관련 컴포넌트
│   └── layout/            # 레이아웃 컴포넌트
├── types/                 # 공유 타입 정의
└── constants/             # 상수 정의
```

## 핵심 설계 결정

### 1. Parser Interface 추상화

```typescript
interface ChatParser {
  parseMessages(rawText: string): ChatMessage[];
  extractIntent(message: ChatMessage, context?: ChatMessage[]): ParsedIntent;
}
```

MVP에서는 `RuleBasedParser`를 사용하고, 이후 `LLMParser`로 교체 가능.
환경변수 `PARSER_TYPE=rule|llm`으로 전환.

### 2. Human-in-the-Loop 워크플로우

모든 AI 파싱 결과는 반드시 `ReviewTask`를 거침.
신뢰도(confidence)에 따라:
- High (>0.8): 자동 승인 후보 (운영자가 일괄 승인 가능)
- Medium (0.5~0.8): 개별 검수 필요
- Low (<0.5): 수동 입력 권장

### 3. 예치금 원장 무결성

예치금 변동은 반드시 `DepositLedger`를 통해 처리.
`Customer.depositBalance`는 표시 용도의 캐시 값이며,
정합성 검증 시 ledger 합산과 비교.

### 4. 대화 중복 처리

같은 대화 파일을 재업로드할 경우:
- `ChatMessage`의 (timestamp + sender + content) 해시로 중복 감지
- 이미 처리된 메시지는 건너뛰기
- 새로운 메시지만 추가 파싱

## 환경 설정

```env
# .env.example
DATABASE_URL="file:./dev.db"
PARSER_TYPE="rule"              # rule | llm
ANTHROPIC_API_KEY=""            # LLM 파서 사용 시
NEXT_PUBLIC_APP_NAME="GongguMate"
```

## 확장 고려사항

| 확장 | 방법 |
|------|------|
| DB 전환 | Prisma schema의 provider만 변경 + 마이그레이션 |
| AI 모델 교체 | Parser interface 구현체 추가 |
| 멀티 사용자 | NextAuth.js 추가 |
| 웹 주문 | 고객용 public 페이지 추가 |
| 실시간 알림 | WebSocket 또는 Server-Sent Events 추가 |
