import {
  ChatParser,
  ParsedMessage,
  IntentResult,
  IntentType,
  ExtractedData,
} from "./types";
import { parseKakaoChat } from "./kakao-chat.parser";

/**
 * 규칙 기반 대화 파서 (MVP)
 * 키워드 매칭 + 정규식으로 의도 분류 및 엔티티 추출
 */

// ── 키워드 사전 ──

const ORDER_KEYWORDS = [
  "주문",
  "신청",
  "부탁",
  "넣어",
  "추가",
  "살게",
  "살래",
  "구매",
  "사고싶",
  "사줘",
  "담아",
  "할게요",
  "할겠습니다",
  "해주세요",
];

const CHANGE_KEYWORDS = [
  "변경",
  "수정",
  "바꿔",
  "바꾸",
  "에서",
  "으로",
  "→",
  "->",
  "추가로",
  "더",
  "빼",
];

const CANCEL_KEYWORDS = [
  "취소",
  "안할",
  "안살",
  "빼주",
  "빼줘",
  "안할게",
  "필요없",
  "괜찮아",
];

const PAYMENT_KEYWORDS = [
  "입금",
  "송금",
  "보냈",
  "이체",
  "예치금",
  "결제",
  "완료",
  "넣었",
  "보내드",
];

const INQUIRY_KEYWORDS = [
  "얼마",
  "가격",
  "언제",
  "배송",
  "어떻게",
  "어떤",
  "있나",
  "되나",
  "문의",
  "궁금",
];

const CHAT_KEYWORDS = [
  "ㅋㅋ",
  "ㅎㅎ",
  "ㅠㅠ",
  "감사",
  "고마",
  "안녕",
  "수고",
  "반가",
  "네네",
  "넵",
  "좋아요",
  "👍",
  "❤",
  "🙏",
];

// ── 수량 추출 패턴 ──

const QUANTITY_PATTERN =
  /(\d+)\s*(개|박스|box|kg|킬로|팩|세트|봉|묶음|판|통|병|캔|포|장|봉지|팩)/i;

const QUANTITY_KOREAN_PATTERN =
  /(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(개|박스|kg|팩|세트|봉|묶음)/;

const KOREAN_NUM_MAP: Record<string, number> = {
  한: 1,
  두: 2,
  세: 3,
  네: 4,
  다섯: 5,
  여섯: 6,
  일곱: 7,
  여덟: 8,
  아홉: 9,
  열: 10,
};

// ── 주소 패턴 ──
const ADDRESS_KEYWORDS = ["주소", "배송지", "택배", "우편"];
const ADDRESS_PATTERN =
  /(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)[시도]?\s/;

// ── 금액 패턴 ──
const AMOUNT_PATTERN = /(\d[\d,]*)\s*(원|만원)/;

function matchKeywords(
  content: string,
  keywords: string[]
): { matched: boolean; count: number } {
  let count = 0;
  for (const kw of keywords) {
    if (content.includes(kw)) count++;
  }
  return { matched: count > 0, count };
}

function extractQuantity(
  content: string
): { quantity: number; unit: string } | null {
  // 숫자 + 단위
  const numMatch = content.match(QUANTITY_PATTERN);
  if (numMatch) {
    return { quantity: parseInt(numMatch[1]), unit: numMatch[2] };
  }
  // 한국어 수사 + 단위
  const korMatch = content.match(QUANTITY_KOREAN_PATTERN);
  if (korMatch) {
    return {
      quantity: KOREAN_NUM_MAP[korMatch[1]] || 1,
      unit: korMatch[2],
    };
  }
  return null;
}

function extractAmount(content: string): number | null {
  const match = content.match(AMOUNT_PATTERN);
  if (!match) return null;
  const num = parseInt(match[1].replace(/,/g, ""));
  return match[2] === "만원" ? num * 10000 : num;
}

function extractProductName(
  content: string,
  activeProducts?: string[]
): string | undefined {
  if (!activeProducts || activeProducts.length === 0) return undefined;

  // 정확 매칭 우선
  for (const product of activeProducts) {
    if (content.includes(product)) return product;
  }

  // 부분 매칭 (상품명이 2글자 이상인 경우)
  for (const product of activeProducts) {
    if (product.length >= 2) {
      const parts = product.split(/\s+/);
      for (const part of parts) {
        if (part.length >= 2 && content.includes(part)) return product;
      }
    }
  }

  return undefined;
}

function isQuestion(content: string): boolean {
  return (
    content.includes("?") ||
    content.includes("？") ||
    /[가-힣](까|나)\??\s*$/.test(content)
  );
}

export class RuleBasedParser implements ChatParser {
  parseMessages(rawText: string): ParsedMessage[] {
    return parseKakaoChat(rawText);
  }

  extractIntent(
    message: ParsedMessage,
    context?: ParsedMessage[],
    activeProducts?: string[]
  ): IntentResult {
    const content = message.content;

    if (message.isSystemMessage) {
      return {
        intentType: "CHAT",
        confidence: 1.0,
        extractedData: { rawText: content },
      };
    }

    const cancel = matchKeywords(content, CANCEL_KEYWORDS);
    const change = matchKeywords(content, CHANGE_KEYWORDS);
    const payment = matchKeywords(content, PAYMENT_KEYWORDS);
    const order = matchKeywords(content, ORDER_KEYWORDS);
    const inquiry = matchKeywords(content, INQUIRY_KEYWORDS);
    const chat = matchKeywords(content, CHAT_KEYWORDS);

    const quantity = extractQuantity(content);
    const amount = extractAmount(content);
    const productName = extractProductName(content, activeProducts);

    const addressKw = matchKeywords(content, ADDRESS_KEYWORDS);
    const hasAddress = ADDRESS_PATTERN.test(content);

    const extractedData: ExtractedData = {
      rawText: content,
      productName,
      quantity: quantity?.quantity,
      unit: quantity?.unit,
      amount: amount ?? undefined,
      address: hasAddress ? content.replace(/.*?-\s*/, "").trim() : undefined,
    };

    // ── 의도 분류 (우선순위 순) ──

    // 주소/배송지 변경
    if (addressKw.matched || (hasAddress && change.matched)) {
      extractedData.changeType = "ADDRESS";
      return {
        intentType: "CHANGE",
        confidence: 0.75,
        extractedData,
        reasoning: "주소/배송지 변경 요청",
      };
    }

    // 입금/결제 (취소보다 먼저: "예치금에서 빼주세요"는 결제 의도)
    if (payment.matched) {
      return {
        intentType: "PAYMENT",
        confidence: 0.7 + payment.count * 0.1,
        extractedData,
      };
    }

    // 취소
    if (cancel.matched) {
      return {
        intentType: "CANCEL",
        confidence: 0.7 + cancel.count * 0.1,
        extractedData,
      };
    }

    // 변경 (수량/옵션 변경 시 수량 표현도 있을 수 있음)
    if (change.matched && (quantity || order.matched)) {
      if (/더|추가/.test(content)) extractedData.changeType = "ADD";
      else if (/빼|줄/.test(content)) extractedData.changeType = "REDUCE";
      else extractedData.changeType = "QUANTITY";
      return {
        intentType: "CHANGE",
        confidence: 0.6 + change.count * 0.1,
        extractedData,
      };
    }

    // 주문 (명시적 키워드 + 수량)
    if (order.matched && quantity) {
      let conf = 0.8;
      if (productName) conf += 0.1;
      return {
        intentType: "ORDER",
        confidence: Math.min(conf, 1.0),
        extractedData,
      };
    }

    // 주문 (수량만 있는 경우)
    if (quantity) {
      let conf = 0.6;
      if (productName) conf += 0.15;
      if (order.matched) conf += 0.1;
      return {
        intentType: "ORDER",
        confidence: Math.min(conf, 1.0),
        extractedData,
      };
    }

    // 주문 (키워드만 있고 수량 없는 경우)
    if (order.matched) {
      return {
        intentType: "ORDER",
        confidence: 0.5,
        extractedData,
      };
    }

    // 짧은 메시지 - 암시적 주문 (컨텍스트 필요, 문의보다 먼저 체크)
    const implicitOrder = /저도|나도|같은|동일|마찬가지/.test(content);
    if (implicitOrder) {
      return {
        intentType: "ORDER",
        confidence: 0.4,
        extractedData,
        reasoning: "암시적 주문 표현 - 컨텍스트 확인 필요",
      };
    }

    // 문의
    if (inquiry.matched || isQuestion(content)) {
      return {
        intentType: "INQUIRY",
        confidence: 0.7 + inquiry.count * 0.1,
        extractedData,
      };
    }

    // 일상 대화
    if (chat.matched) {
      return {
        intentType: "CHAT",
        confidence: 0.7,
        extractedData,
      };
    }

    return {
      intentType: "UNKNOWN",
      confidence: 0.3,
      extractedData,
    };
  }
}
