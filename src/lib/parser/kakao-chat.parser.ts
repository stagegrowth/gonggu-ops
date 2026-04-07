import { ParsedMessage } from "./types";

/**
 * 카카오톡 대화 export 파일을 메시지 단위로 분리하는 파서
 *
 * 카카오톡 export 형식 예시:
 * --------------- 2024년 3월 15일 금요일 ---------------
 * [홍길동] [오후 2:30] 사과 2박스 주문합니다
 * [김영희] [오후 2:35] 저도 사과 1박스요
 *
 * 또는 (PC 버전):
 * 2024년 3월 15일 오후 2:30, 홍길동 : 사과 2박스 주문합니다
 */

// 날짜 구분선 패턴
const DATE_LINE_PATTERN =
  /^-+\s*(\d{4}년\s*\d{1,2}월\s*\d{1,2}일\s*.+?)\s*-+$/;

// 모바일 메시지 패턴: [발신자] [오전/오후 시:분] 내용
const MOBILE_MESSAGE_PATTERN =
  /^\[(.+?)\]\s*\[(오전|오후)\s*(\d{1,2}):(\d{2})\]\s*(.+)$/;

// PC 메시지 패턴: 2024년 3월 15일 오후 2:30, 발신자 : 내용
const PC_MESSAGE_PATTERN =
  /^(\d{4}년\s*\d{1,2}월\s*\d{1,2}일)\s*(오전|오후)\s*(\d{1,2}):(\d{2}),\s*(.+?)\s*:\s*(.+)$/;

// 시스템 메시지 패턴
const SYSTEM_PATTERNS = [
  /님이 들어왔습니다/,
  /님이 나갔습니다/,
  /님을 내보냈습니다/,
  /채팅방 관리자가/,
  /님이 메시지를 가렸습니다/,
];

function parseKoreanDate(dateStr: string): Date {
  const match = dateStr.match(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  if (!match) return new Date();
  return new Date(
    parseInt(match[1]),
    parseInt(match[2]) - 1,
    parseInt(match[3])
  );
}

function convertToHour24(
  ampm: string,
  hour: number,
  minute: number
): { hour: number; minute: number } {
  let h = hour;
  if (ampm === "오후" && h !== 12) h += 12;
  if (ampm === "오전" && h === 12) h = 0;
  return { hour: h, minute };
}

function isSystemMessage(content: string): boolean {
  return SYSTEM_PATTERNS.some((p) => p.test(content));
}

export function parseKakaoChat(rawText: string): ParsedMessage[] {
  const lines = rawText.split("\n");
  const messages: ParsedMessage[] = [];
  let currentDate = new Date();
  let pendingContent: string | null = null;
  let pendingMessage: Omit<ParsedMessage, "content"> | null = null;

  function flushPending() {
    if (pendingMessage && pendingContent !== null) {
      messages.push({
        ...pendingMessage,
        content: pendingContent.trim(),
      });
    }
    pendingMessage = null;
    pendingContent = null;
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 날짜 구분선
    const dateMatch = trimmed.match(DATE_LINE_PATTERN);
    if (dateMatch) {
      flushPending();
      currentDate = parseKoreanDate(dateMatch[1]);
      continue;
    }

    // 모바일 메시지
    const mobileMatch = trimmed.match(MOBILE_MESSAGE_PATTERN);
    if (mobileMatch) {
      flushPending();
      const [, sender, ampm, hourStr, minStr, content] = mobileMatch;
      const { hour, minute } = convertToHour24(
        ampm,
        parseInt(hourStr),
        parseInt(minStr)
      );
      const timestamp = new Date(currentDate);
      timestamp.setHours(hour, minute, 0, 0);

      pendingMessage = {
        timestamp,
        sender,
        isSystemMessage: isSystemMessage(content),
      };
      pendingContent = content;
      continue;
    }

    // PC 메시지
    const pcMatch = trimmed.match(PC_MESSAGE_PATTERN);
    if (pcMatch) {
      flushPending();
      const [, dateStr, ampm, hourStr, minStr, sender, content] = pcMatch;
      const date = parseKoreanDate(dateStr);
      const { hour, minute } = convertToHour24(
        ampm,
        parseInt(hourStr),
        parseInt(minStr)
      );
      date.setHours(hour, minute, 0, 0);

      pendingMessage = {
        timestamp: date,
        sender,
        isSystemMessage: isSystemMessage(content),
      };
      pendingContent = content;
      continue;
    }

    // 어떤 패턴에도 매칭되지 않으면 이전 메시지의 연속 (멀티라인)
    if (pendingContent !== null) {
      pendingContent += "\n" + trimmed;
    }
  }

  flushPending();
  return messages;
}
