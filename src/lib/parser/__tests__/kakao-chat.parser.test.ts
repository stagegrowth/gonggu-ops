import { describe, it, expect } from "vitest";
import { parseKakaoChat } from "../kakao-chat.parser";

const SAMPLE_CHAT = `--------------- 2026년 3월 18일 월요일 ---------------
[홍길동] [오후 1:15] 사과 2박스 주문합니다
[김영희] [오후 1:20] 저도 사과 1박스요
[운영자] [오후 1:30] 네 접수했습니다!
[철수아빠] [오후 2:00] 사과 맛있나요?
[홍길동] [오후 3:00] 아 사과 2박스에서 3박스로 변경해주세요
[김영희] [오후 3:30] 입금했습니다 국민은행 김영희`;

describe("parseKakaoChat", () => {
  it("모바일 형식 메시지를 올바르게 파싱한다", () => {
    const messages = parseKakaoChat(SAMPLE_CHAT);
    expect(messages.length).toBe(6);
  });

  it("발신자를 올바르게 추출한다", () => {
    const messages = parseKakaoChat(SAMPLE_CHAT);
    expect(messages[0].sender).toBe("홍길동");
    expect(messages[1].sender).toBe("김영희");
    expect(messages[3].sender).toBe("철수아빠");
  });

  it("메시지 내용을 올바르게 추출한다", () => {
    const messages = parseKakaoChat(SAMPLE_CHAT);
    expect(messages[0].content).toBe("사과 2박스 주문합니다");
    expect(messages[4].content).toBe("아 사과 2박스에서 3박스로 변경해주세요");
  });

  it("시간을 올바르게 변환한다", () => {
    const messages = parseKakaoChat(SAMPLE_CHAT);
    // 오후 1:15 → 13:15
    expect(messages[0].timestamp.getHours()).toBe(13);
    expect(messages[0].timestamp.getMinutes()).toBe(15);
    // 오후 3:00 → 15:00
    expect(messages[4].timestamp.getHours()).toBe(15);
  });

  it("빈 입력에 대해 빈 배열을 반환한다", () => {
    expect(parseKakaoChat("")).toEqual([]);
    expect(parseKakaoChat("   \n  \n  ")).toEqual([]);
  });

  it("날짜 구분선만 있는 경우 빈 배열을 반환한다", () => {
    const input = "--------------- 2026년 3월 18일 월요일 ---------------";
    expect(parseKakaoChat(input)).toEqual([]);
  });

  it("멀티라인 메시지를 처리한다", () => {
    const input = `--------------- 2026년 3월 18일 월요일 ---------------
[운영자] [오후 1:00] 공지사항입니다
사과 5kg 25,000원
10kg 45,000원
주문은 채팅방에 남겨주세요
[홍길동] [오후 1:15] 사과 주문합니다`;

    const messages = parseKakaoChat(input);
    expect(messages.length).toBe(2);
    expect(messages[0].content).toContain("사과 5kg 25,000원");
    expect(messages[0].content).toContain("주문은 채팅방에 남겨주세요");
  });
});
