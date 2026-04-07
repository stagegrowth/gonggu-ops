import { describe, it, expect } from "vitest";
import { RuleBasedParser } from "../rule-based.parser";

const parser = new RuleBasedParser();

function msg(content: string) {
  return {
    timestamp: new Date(),
    sender: "테스트",
    content,
    isSystemMessage: false,
  };
}

const PRODUCTS = ["부사 사과", "한우 등심", "한우 갈비"];

describe("RuleBasedParser - 의도 분류", () => {
  it("명시적 주문을 ORDER로 분류한다", () => {
    const cases = [
      "사과 2박스 주문합니다",
      "부사 사과 2박스 부탁드려요",
      "사과 3개 넣어주세요",
      "한우 등심 1팩 신청합니다",
    ];
    for (const c of cases) {
      const result = parser.extractIntent(msg(c), undefined, PRODUCTS);
      expect(result.intentType).toBe("ORDER");
      expect(result.confidence).toBeGreaterThanOrEqual(0.6);
    }
  });

  it("수량이 있는 메시지를 ORDER로 분류한다", () => {
    const result = parser.extractIntent(msg("사과 2박스요"), undefined, PRODUCTS);
    expect(result.intentType).toBe("ORDER");
  });

  it("한국어 수사를 인식한다", () => {
    const result = parser.extractIntent(msg("사과 두 박스요"), undefined, PRODUCTS);
    expect(result.intentType).toBe("ORDER");
    expect(result.extractedData.quantity).toBe(2);
  });

  it("취소를 CANCEL로 분류한다", () => {
    const cases = ["사과 취소할게요", "주문 취소요", "안할게요"];
    for (const c of cases) {
      const result = parser.extractIntent(msg(c));
      expect(result.intentType).toBe("CANCEL");
    }
  });

  it("입금을 PAYMENT로 분류한다", () => {
    const cases = [
      "입금했습니다",
      "국민은행 홍길동 입금완료",
      "예치금에서 빼주세요",
    ];
    for (const c of cases) {
      const result = parser.extractIntent(msg(c));
      expect(result.intentType).toBe("PAYMENT");
    }
  });

  it("문의를 INQUIRY로 분류한다", () => {
    const cases = ["사과 얼마예요?", "배송은 언제쯤?", "가격이 어떻게 되나요"];
    for (const c of cases) {
      const result = parser.extractIntent(msg(c));
      expect(result.intentType).toBe("INQUIRY");
    }
  });

  it("일상 대화를 CHAT으로 분류한다", () => {
    const result = parser.extractIntent(msg("ㅋㅋㅋ 감사합니다"));
    expect(result.intentType).toBe("CHAT");
  });

  it("애매한 표현을 낮은 신뢰도로 분류한다", () => {
    const result = parser.extractIntent(msg("저도요"));
    expect(result.intentType).toBe("ORDER");
    expect(result.confidence).toBeLessThanOrEqual(0.5);
  });

  it("변경을 CHANGE로 분류한다", () => {
    const result = parser.extractIntent(
      msg("2박스에서 3박스로 변경해주세요")
    );
    expect(result.intentType).toBe("CHANGE");
  });

  it("주소 변경을 CHANGE(ADDRESS)로 분류한다", () => {
    const result = parser.extractIntent(
      msg("주소 변경이요 - 서울시 서초구 반포대로 10")
    );
    expect(result.intentType).toBe("CHANGE");
    expect(result.extractedData.changeType).toBe("ADDRESS");
  });

  it("배송지 포함 메시지를 CHANGE(ADDRESS)로 분류한다", () => {
    const result = parser.extractIntent(
      msg("배송지 경기도 성남시 분당구 판교역로 235")
    );
    expect(result.intentType).toBe("CHANGE");
    expect(result.extractedData.changeType).toBe("ADDRESS");
  });
});

describe("RuleBasedParser - 엔티티 추출", () => {
  it("상품명을 매칭한다", () => {
    const result = parser.extractIntent(
      msg("부사 사과 2박스 주문합니다"),
      undefined,
      PRODUCTS
    );
    expect(result.extractedData.productName).toBe("부사 사과");
  });

  it("수량과 단위를 추출한다", () => {
    const result = parser.extractIntent(msg("사과 3박스요"));
    expect(result.extractedData.quantity).toBe(3);
    expect(result.extractedData.unit).toBe("박스");
  });

  it("금액을 추출한다", () => {
    const result = parser.extractIntent(msg("25000원 입금했습니다"));
    expect(result.extractedData.amount).toBe(25000);
  });

  it("만원 단위를 처리한다", () => {
    const result = parser.extractIntent(msg("3만원 입금했습니다"));
    expect(result.extractedData.amount).toBe(30000);
  });

  it("주소를 추출한다", () => {
    const result = parser.extractIntent(
      msg("주소 변경이요 - 서울시 서초구 반포대로 10")
    );
    expect(result.extractedData.address).toContain("서울시");
  });

  it("변경 하위 유형을 분류한다", () => {
    const add = parser.extractIntent(msg("사과 1박스 더 추가해주세요"));
    expect(add.intentType).toBe("CHANGE");
    expect(add.extractedData.changeType).toBe("ADD");
  });
});
