# 도메인 모델

## 엔티티 관계도 (텍스트)

```
Customer 1──N Order
Customer 1──N DepositLedger
Customer 1──N ChatAlias (카카오톡 닉네임 매핑)

GroupBuyCampaign 1──N Product
GroupBuyCampaign 1──N Order

Order 1──N OrderItem
Order N──1 Customer
Order N──1 GroupBuyCampaign
Order 1──N OrderStatusHistory
Order 1──N Payment

Product 1──N ProductOption
OrderItem N──1 Product
OrderItem N──0..1 ProductOption

ChatUpload 1──N ChatMessage
ChatMessage 1──0..1 ParsedIntent
ParsedIntent 1──0..1 ReviewTask
ReviewTask → Order (승인 시 주문 생성)
```

## 엔티티 상세

### Customer (고객)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| name | string | 고객 실명 |
| phone | string? | 연락처 (선택) |
| address | string? | 기본 배송지 |
| memo | string? | 운영자 메모 |
| depositBalance | decimal | 예치금 잔액 (계산 필드, ledger 합산) |
| createdAt | datetime | 등록일 |
| updatedAt | datetime | 수정일 |

### ChatAlias (카카오톡 닉네임 매핑)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| customerId | UUID | FK → Customer |
| alias | string | 카카오톡 닉네임 |
| source | string | 매핑 출처 (manual/auto) |

> 한 고객이 여러 닉네임을 사용할 수 있음 (카톡 닉네임 변경, 다른 대화방 닉네임 등)

### GroupBuyCampaign (공동구매 캠페인)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| title | string | 캠페인 제목 (예: "3월 사과 공구") |
| description | string? | 상세 설명 |
| status | enum | DRAFT / ACTIVE / CLOSED / SETTLED |
| startDate | datetime? | 공구 시작일 |
| endDate | datetime? | 공구 마감일 |
| createdAt | datetime | 생성일 |
| updatedAt | datetime | 수정일 |

### Product (상품)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| campaignId | UUID | FK → GroupBuyCampaign |
| name | string | 상품명 (예: "부사 사과") |
| price | decimal | 단가 |
| unit | string | 단위 (예: "박스", "kg", "개") |
| maxQuantity | int? | 최대 수량 제한 |
| isActive | boolean | 판매 가능 여부 |

### ProductOption (상품 옵션)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| productId | UUID | FK → Product |
| name | string | 옵션명 (예: "대/중/소", "3kg/5kg") |
| priceAdjustment | decimal | 가격 조정 (+/-) |

### Order (주문)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| orderNumber | string | 주문번호 (자동 생성) |
| customerId | UUID | FK → Customer |
| campaignId | UUID | FK → GroupBuyCampaign |
| status | enum | PENDING / CONFIRMED / PAID / PREPARING / SHIPPING / COMPLETED / CANCELLED |
| totalAmount | decimal | 총 금액 |
| shippingAddress | string? | 배송지 |
| memo | string? | 주문 메모 |
| source | enum | CHAT_PARSE / MANUAL / WEB (주문 출처) |
| sourceMessageId | UUID? | FK → ChatMessage (대화 파싱으로 생성된 경우) |
| createdAt | datetime | 주문일 |
| updatedAt | datetime | 수정일 |

### OrderItem (주문 항목)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| orderId | UUID | FK → Order |
| productId | UUID | FK → Product |
| optionId | UUID? | FK → ProductOption |
| quantity | int | 수량 |
| unitPrice | decimal | 단가 (주문 시점 가격 스냅샷) |
| subtotal | decimal | 소계 |

### OrderStatusHistory (주문 상태 이력)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| orderId | UUID | FK → Order |
| fromStatus | enum? | 이전 상태 |
| toStatus | enum | 변경된 상태 |
| reason | string? | 변경 사유 |
| createdAt | datetime | 변경일시 |

### Payment (결제/입금)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| orderId | UUID | FK → Order |
| method | enum | BANK_TRANSFER / DEPOSIT / CASH / OTHER |
| amount | decimal | 금액 |
| status | enum | PENDING / CONFIRMED / CANCELLED |
| confirmedAt | datetime? | 확인일시 |
| memo | string? | 비고 (예: "국민은행 홍길동") |
| createdAt | datetime | 생성일 |

### DepositLedger (예치금 원장)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| customerId | UUID | FK → Customer |
| type | enum | DEPOSIT / WITHDRAW / REFUND / ADJUSTMENT |
| amount | decimal | 변동액 (양수: 증가, 음수: 감소) |
| balance | decimal | 변동 후 잔액 |
| orderId | UUID? | FK → Order (관련 주문) |
| description | string | 설명 |
| createdAt | datetime | 발생일시 |

### ChatUpload (대화 업로드)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| filename | string | 원본 파일명 |
| uploadType | enum | ORDER_PARSE / ANALYSIS (주문 파싱용 / 분석용) |
| rawContent | text | 원본 전문 |
| messageCount | int | 파싱된 메시지 수 |
| status | enum | UPLOADED / PARSING / PARSED / REVIEWED |
| campaignId | UUID? | FK → GroupBuyCampaign (연결된 캠페인) |
| createdAt | datetime | 업로드일시 |

### ChatMessage (대화 메시지)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| uploadId | UUID | FK → ChatUpload |
| timestamp | datetime | 메시지 시간 |
| sender | string | 발신자 (카카오톡 닉네임) |
| content | text | 메시지 내용 |
| messageIndex | int | 업로드 내 순서 |

### ParsedIntent (파싱된 의도)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| messageId | UUID | FK → ChatMessage |
| intentType | enum | ORDER / CHANGE / CANCEL / PAYMENT / INQUIRY / CHAT / UNKNOWN |
| confidence | float | 신뢰도 (0.0 ~ 1.0) |
| extractedData | json | 추출된 구조화 데이터 |
| parserVersion | string | 파서 버전 (추적용) |
| createdAt | datetime | 파싱일시 |

`extractedData` JSON 구조 예시:
```json
{
  "productName": "사과",
  "quantity": 2,
  "unit": "박스",
  "option": "대",
  "rawText": "사과 대 2박스 주문합니다"
}
```

### ReviewTask (검수 작업)

| 속성 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK |
| parsedIntentId | UUID | FK → ParsedIntent |
| status | enum | PENDING / APPROVED / MODIFIED / REJECTED |
| reviewedData | json? | 검수/수정된 데이터 |
| rejectionReason | string? | 거부 사유 태그 |
| resultOrderId | UUID? | FK → Order (승인 결과 생성된 주문) |
| createdAt | datetime | 생성일시 |
| reviewedAt | datetime? | 검수일시 |

## 설계 원칙

1. **예치금은 원장(ledger) 방식**: Customer.depositBalance는 DepositLedger의 합산 결과. 직접 수정 금지.
2. **주문 금액은 스냅샷**: OrderItem.unitPrice는 주문 시점의 가격. 이후 상품 가격이 변경되어도 주문에 영향 없음.
3. **카카오톡 닉네임은 N:1 매핑**: 한 고객이 여러 닉네임 사용 가능 (ChatAlias 테이블).
4. **파싱 결과와 주문은 분리**: ParsedIntent는 "해석"이고, Order는 "확정된 주문". 검수(ReviewTask)를 거쳐 연결됨.
5. **모든 상태 변경은 이력 기록**: OrderStatusHistory로 추적 가능.
