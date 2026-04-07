# GongguMate - 공동구매 운영 자동화

카카오톡 대화 기반 공동구매 주문 관리 시스템.

사장님이 카카오톡 대화를 업로드하면, 시스템이 주문을 자동 파싱하고
운영자 검수 후 주문을 생성하는 반자동화 워크플로우를 제공합니다.

## 주요 기능

- **대화 업로드 및 파싱**: 카카오톡 대화 export 파일을 업로드하면 주문 의도를 자동 추출
- **검수 큐**: AI 파싱 결과를 운영자가 확인/수정/거부하는 Human-in-the-Loop 워크플로우
- **주문 관리**: 주문 생성, 상태 관리, 이력 추적
- **공동구매 캠페인**: 공구 건별 상품/기간 관리
- **고객 관리**: 카카오톡 닉네임 ↔ 고객 매핑
- **예치금 관리**: 고객별 예치금 원장 (충전/차감/환불)
- **대화 분석**: 과거 대화 백업본 라벨링 및 패턴 분석

## 기술 스택

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **ORM**: Prisma
- **Database**: SQLite (MVP) → PostgreSQL (확장)
- **UI**: Tailwind CSS
- **Test**: Vitest

## 시작하기

### 사전 요구사항

- Node.js 18+
- npm 또는 yarn

### 설치 및 실행

```bash
# 의존성 설치
npm install

# Prisma 클라이언트 생성
npm run db:generate

# DB 스키마 적용
npm run db:push

# 샘플 데이터 시드
npm run db:seed

# 개발 서버 실행
npm run dev
```

브라우저에서 `http://localhost:3000` 접속.

### 환경 변수

`.env` 파일을 프로젝트 루트에 생성 (`.env.example` 참고):

```env
DATABASE_URL="file:./dev.db"
PARSER_TYPE="rule"              # rule | llm
ANTHROPIC_API_KEY=""            # LLM 파서 사용 시
NEXT_PUBLIC_APP_NAME="GongguMate"
```

### 테스트

```bash
npm test        # watch 모드
npm run test:run  # 1회 실행
```

### DB 관리

```bash
npm run db:studio   # Prisma Studio (DB 브라우저)
npm run db:reset    # DB 초기화 + 시드
```

## 프로젝트 구조

```
├── docs/                      # 설계 문서
│   ├── requirements.md        # 요구사항 정의서
│   ├── use-cases.md           # 유즈케이스
│   ├── domain-model.md        # 도메인 모델
│   ├── architecture.md        # 아키텍처
│   ├── ai-parsing.md          # AI 파싱 설계
│   ├── import-export.md       # 데이터 import/export
│   ├── order-channel-options.md # 주문 채널 검토
│   ├── kakaotalk-backup-analysis.md # 대화 분석 전략
│   └── roadmap.md             # 개발 로드맵
├── prisma/
│   ├── schema.prisma          # DB 스키마
│   └── seed.ts                # 샘플 데이터
├── src/
│   ├── app/                   # Next.js 페이지 및 API
│   ├── components/            # React 컴포넌트
│   └── lib/
│       ├── parser/            # 대화 파싱 모듈
│       │   ├── types.ts       # 파서 인터페이스 (추상화)
│       │   ├── kakao-chat.parser.ts  # 카카오톡 메시지 분리
│       │   ├── rule-based.parser.ts  # 규칙 기반 의도 파서 (MVP)
│       │   └── index.ts       # 파서 팩토리
│       ├── services/          # 비즈니스 로직
│       └── db.ts              # Prisma 클라이언트
└── uploads/                   # 업로드 파일 (gitignore)
```

## 개발 로드맵

- **Phase 0**: 대화 분석 및 유즈케이스 정리 ← **현재**
- **Phase 1**: 핵심 MVP (대화 파싱 → 검수 → 주문)
- **Phase 2**: 예치금/입금/정산 + 엑셀 연계
- **Phase 3**: 웹 주문 채널 + AI 고도화

자세한 내용은 [docs/roadmap.md](docs/roadmap.md) 참고.
