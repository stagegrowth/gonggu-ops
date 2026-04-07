import { ChatParser } from "./types";
import { RuleBasedParser } from "./rule-based.parser";

export type ParserType = "rule" | "llm";

/**
 * 파서 팩토리 - 환경변수에 따라 적절한 파서 인스턴스를 반환
 */
export function createParser(type?: ParserType): ChatParser {
  const parserType = type || (process.env.PARSER_TYPE as ParserType) || "rule";

  switch (parserType) {
    case "rule":
      return new RuleBasedParser();
    case "llm":
      // TODO: LLM 파서 구현 후 교체
      console.warn("LLM parser not yet implemented, falling back to rule-based");
      return new RuleBasedParser();
    default:
      return new RuleBasedParser();
  }
}

export { type ChatParser, type ParsedMessage, type IntentResult, type IntentType, type ExtractedData } from "./types";
export { parseKakaoChat } from "./kakao-chat.parser";
export { RuleBasedParser } from "./rule-based.parser";
