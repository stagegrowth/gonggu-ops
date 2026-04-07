# AI 활용 설계 - 대화 파싱

## 1. 파싱 파이프라인 개요

```
[카카오톡 대화 원문]
        │
        ▼
[1단계: 메시지 분리] ─── 규칙 기반 (정규식)
  - 날짜/시간/발신자/내용 추출
  - 카카오톡 export 포맷 파싱
        │
        ▼
[2단계: 의도 분류] ─── 규칙 기반 (MVP) → LLM (확장)
  - ORDER / CHANGE / CANCEL / PAYMENT / INQUIRY / CHAT / UNKNOWN
        │
        ▼
[3단계: 엔티티 추출] ─── 규칙 기반 (MVP) → LLM (확장)
  - 상품명, 수량, 옵션, 금액 등
        │
        ▼
[4단계: 신뢰도 산출]
  - 파싱 확실성 평가
        │
        ▼
[5단계: 검수 큐 생성]
  - Human-in-the-Loop
```

## 2. 1단계: 카카오톡 메시지 분리

### 카카오톡 대화 export 형식

카카오톡은 대화 내보내기 시 아래와 같은 텍스트 형식을 사용:

```
--------------- 2024년 3월 15일 금요일 ---------------
[홍길동] [오후 2:30] 사과 2박스 주문합니다
[김영희] [오후 2:35] 저도 사과 1박스요
[운영자] [오후 3:00] 네 접수했습니다!
```

### 파싱 정규식

```typescript
// 날짜 구분선
const DATE_PATTERN = /^-+ (\d{4}년 \d{1,2}월 \d{1,2}일 .+?) -+$/;

// 메시지 패턴
const MESSAGE_PATTERN = /^\[(.+?)\] \[(오전|오후) (\d{1,2}:\d{2})\] (.+)$/;

// 시스템 메시지 (입장/퇴장 등)
const SYSTEM_PATTERN = /^(.+?)님이 (들어왔습니다|나갔습니다|내보냈습니다)/;
```

> **TODO:** 실제 백업본으로 포맷 변형 확인 필요 (PC/모바일 차이, 버전별 차이)

## 3. 2단계: 의도 분류 (Intent Classification)

### 규칙 기반 분류 (MVP)

| 의도 | 키워드/패턴 | 예시 |
|------|-----------|------|
| **ORDER** | 주문, 신청, 부탁, 넣어, 추가, ~요/합니다 + 수량 | "사과 2박스 주문합니다" |
| **CHANGE** | 변경, 수정, 바꿔, 추가, 빼, →, 에서~로 | "3박스로 변경해주세요" |
| **CANCEL** | 취소, 빼주세요, 안할게요, 안살게요 | "사과 취소할게요" |
| **PAYMENT** | 입금, 송금, 보냈, 예치금, 결제 | "입금했습니다" |
| **INQUIRY** | 얼마, 언제, 가격, 배송, ?, 문의 | "사과 얼마예요?" |
| **CHAT** | ㅋㅋ, ㅎㅎ, 감사, 네, 좋아요 (의도 없는 대화) | "ㅋㅋ 맛있겠다" |
| **UNKNOWN** | 위 패턴 모두 미매칭 또는 애매한 경우 | "저도요" |

### 분류 알고리즘 (MVP)

```typescript
function classifyIntent(content: string): IntentType {
  // 1. 키워드 기반 1차 분류
  const keywords = matchKeywords(content);

  // 2. 수량 표현 존재 여부 (주문 관련 힌트)
  const hasQuantity = /\d+\s*(개|박스|kg|팩|세트|봉|묶음)/.test(content);

  // 3. 규칙 적용
  if (keywords.cancel) return 'CANCEL';
  if (keywords.change) return 'CHANGE';
  if (keywords.payment) return 'PAYMENT';
  if (keywords.order || hasQuantity) return 'ORDER';
  if (keywords.inquiry || content.includes('?')) return 'INQUIRY';
  if (keywords.chat) return 'CHAT';

  return 'UNKNOWN';
}
```

### LLM 기반 분류 (Phase 3)

```
프롬프트 설계:
"다음 카카오톡 메시지의 의도를 분류하세요.
분류 기준: ORDER(주문), CHANGE(변경), CANCEL(취소), PAYMENT(입금), INQUIRY(문의), CHAT(일상대화)

컨텍스트 (이전 3개 메시지):
{context_messages}

분류할 메시지:
발신자: {sender}
내용: {content}

현재 진행 중인 공동구매:
{active_campaigns}

JSON 형식으로 응답:
{
  "intent": "ORDER",
  "confidence": 0.95,
  "extracted": {
    "productName": "사과",
    "quantity": 2,
    "unit": "박스"
  },
  "reasoning": "수량과 상품명이 명시적이며 주문 의사가 명확함"
}"
```

## 4. 3단계: 엔티티 추출 (Entity Extraction)

### 추출 대상

| 엔티티 | 추출 방법 | 예시 |
|--------|----------|------|
| **상품명** | 활성 캠페인의 상품명과 매칭 | "사과" → Product(사과) |
| **수량** | 숫자 + 단위 패턴 | "2박스" → quantity: 2, unit: "박스" |
| **옵션** | 상품 옵션 목록과 매칭 | "대" → Option(대) |
| **금액** | 숫자 + 원/만원 패턴 | "3만원" → 30000 |
| **은행/입금자** | 은행명 + 이름 패턴 | "국민 홍길동" → bank: 국민, name: 홍길동 |

### 상품명 매칭 전략

활성 캠페인의 상품명을 기준으로 유사도 매칭:
- 정확 매칭: "부사 사과" == "부사 사과"
- 부분 매칭: "사과" ∈ "부사 사과"
- 초성 매칭: "ㅅㄱ" → "사과" (Phase 3)
- 활성 캠페인이 1개이고 상품이 1개이면, 상품명 생략된 주문도 매칭 가능

## 5. 4단계: 신뢰도 산출

### 신뢰도 기준

| 점수 | 기준 | 예시 |
|------|------|------|
| **High (0.8~1.0)** | 명시적 주문 표현 + 상품/수량 모두 추출 | "사과 2박스 주문합니다" |
| **Medium (0.5~0.8)** | 주문 의도는 있으나 일부 정보 누락 | "사과 부탁드려요" (수량 누락) |
| **Low (0.3~0.5)** | 주문일 수 있으나 불확실 | "저도요" |
| **Very Low (<0.3)** | 주문이 아닐 가능성 높음 | "사과 맛있나요?" |

### 신뢰도 산출 공식 (규칙 기반)

```typescript
function calculateConfidence(intent: ParsedIntent): number {
  let score = 0.5; // 기본

  // 명시적 주문 키워드 → +0.2
  if (hasExplicitOrderKeyword(intent)) score += 0.2;

  // 상품명 매칭 성공 → +0.15
  if (intent.productMatched) score += 0.15;

  // 수량 추출 성공 → +0.15
  if (intent.quantityExtracted) score += 0.15;

  // 애매한 표현 → -0.2
  if (isAmbiguous(intent)) score -= 0.2;

  // 질문형 → -0.3
  if (isQuestion(intent)) score -= 0.3;

  return Math.max(0, Math.min(1, score));
}
```

## 6. 5단계: Human-in-the-Loop 검수

### 검수 화면 설계

```
┌──────────────────────────────────────────────────┐
│  검수 큐 (15건 대기)          [일괄승인] [필터]   │
├──────────────────────────────────────────────────┤
│                                                  │
│  ┌─ 메시지 #1 ──── 신뢰도: 🟢 High (0.92) ────┐ │
│  │ [홍길동] 사과 2박스 주문합니다               │ │
│  │                                              │ │
│  │ 추출: 상품=사과, 수량=2, 단위=박스           │ │
│  │ 캠페인: 3월 사과 공구                        │ │
│  │ 고객: 홍길동 (기존 고객)                     │ │
│  │                                              │ │
│  │ [✅ 승인]  [✏️ 수정 후 승인]  [❌ 거부]      │ │
│  └──────────────────────────────────────────────┘ │
│                                                  │
│  ┌─ 메시지 #2 ──── 신뢰도: 🟡 Medium (0.62) ──┐ │
│  │ [김영희] 저도요                              │ │
│  │                                              │ │
│  │ 컨텍스트:                                    │ │
│  │   [홍길동] 사과 2박스 주문합니다             │ │
│  │   → [김영희] 저도요                          │ │
│  │                                              │ │
│  │ 추출: 상품=사과(?), 수량=?(미추출)           │ │
│  │ ⚠️ 수량 미확인 - 검수 필요                   │ │
│  │                                              │ │
│  │ [✅ 승인]  [✏️ 수정 후 승인]  [❌ 거부]      │ │
│  └──────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────┘
```

### 검수 결과 → 피드백 루프

검수 결과는 향후 파서 개선을 위한 학습 데이터로 축적:

```
검수 결과 데이터:
{
  "originalMessage": "저도요",
  "parsedIntent": "ORDER",
  "parsedConfidence": 0.62,
  "reviewAction": "MODIFIED",
  "correctedData": {
    "intent": "ORDER",
    "productName": "사과",
    "quantity": 1,
    "unit": "박스"
  },
  "reviewerNote": "이전 메시지 맥락으로 사과 1박스 주문 확인"
}
```

이 데이터가 축적되면:
1. 규칙 기반 파서의 패턴 보완 (수동)
2. LLM 파서의 few-shot 예시로 활용 (자동)
3. 파서 성능 메트릭 산출 (정확도, 재현율)

## 7. 혼합 전략: 규칙 + AI

| 단계 | 규칙 기반 | AI 기반 | 비고 |
|------|----------|---------|------|
| 메시지 분리 | ✅ (정규식) | ❌ | 포맷이 정형화되어 있으므로 규칙만으로 충분 |
| 의도 분류 | ✅ (MVP) | ✅ (Phase 3) | 키워드 → LLM 으로 점진 교체 |
| 엔티티 추출 | ✅ (MVP) | ✅ (Phase 3) | 정규식 → LLM 으로 점진 교체 |
| 컨텍스트 해석 | ❌ | ✅ (Phase 3) | "저도요" 같은 표현은 LLM 필요 |
| 애매한 표현 | → UNKNOWN | ✅ (Phase 3) | 규칙으로 불가 → LLM으로 보완 |

## 8. 데이터 축적 구조

### 라벨링 데이터 스키마

검수 완료된 데이터가 자동으로 학습 데이터셋으로 축적:

```
ChatMessage + ParsedIntent + ReviewTask
  → LabeledData (자동 생성)
     - input: 원문 메시지 + 컨텍스트
     - expected_intent: 검수 확정 의도
     - expected_entities: 검수 확정 엔티티
     - was_correct: AI 파싱이 맞았는지
```

### 파서 성능 추적

```
ParserMetrics:
  - total_parsed: 전체 파싱 건수
  - auto_approved: 자동 승인 건수 (정확)
  - modified: 수정 후 승인 건수
  - rejected: 거부 건수
  - accuracy: auto_approved / total_parsed
```

이 메트릭으로 파서 버전별 성능 비교 가능.
