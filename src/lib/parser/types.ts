/**
 * 파서 인터페이스 - 규칙 기반 / LLM 기반 모두 이 인터페이스를 구현
 */

export type IntentType =
  | "ORDER"
  | "CHANGE"
  | "CANCEL"
  | "PAYMENT"
  | "INQUIRY"
  | "CHAT"
  | "UNKNOWN";

export interface ParsedMessage {
  timestamp: Date;
  sender: string;
  content: string;
  isSystemMessage: boolean;
}

export interface ExtractedData {
  productName?: string;
  quantity?: number;
  unit?: string;
  option?: string;
  amount?: number;
  bankInfo?: string;
  address?: string;
  changeType?: "QUANTITY" | "OPTION" | "ADDRESS" | "ADD" | "REDUCE";
  rawText: string;
}

export interface IntentResult {
  intentType: IntentType;
  confidence: number;
  extractedData: ExtractedData;
  reasoning?: string;
}

export interface ChatParser {
  /**
   * 원문 텍스트를 메시지 단위로 분리
   */
  parseMessages(rawText: string): ParsedMessage[];

  /**
   * 개별 메시지의 의도를 분류하고 엔티티를 추출
   * @param message 분석 대상 메시지
   * @param context 전후 컨텍스트 메시지 (선택)
   * @param activeProducts 현재 활성 캠페인의 상품명 목록 (매칭용)
   */
  extractIntent(
    message: ParsedMessage,
    context?: ParsedMessage[],
    activeProducts?: string[]
  ): IntentResult;
}
