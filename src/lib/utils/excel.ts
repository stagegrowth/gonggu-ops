import * as XLSX from "xlsx";

export interface SheetData {
  name: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

/**
 * Parse an Excel or CSV file buffer into structured sheet data.
 * Handles BOM for CSV, Korean date formats, and auto-detects headers.
 */
export function parseExcelFile(buffer: Buffer): SheetData[] {
  // Handle BOM for CSV
  let data: Buffer = buffer;
  if (
    buffer[0] === 0xef &&
    buffer[1] === 0xbb &&
    buffer[2] === 0xbf
  ) {
    data = buffer.subarray(3);
  }

  const workbook = XLSX.read(data, {
    type: "buffer",
    cellDates: true,
    dateNF: "yyyy-mm-dd",
    codepage: 65001, // UTF-8
  });

  const sheets: SheetData[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      worksheet,
      { defval: "" }
    );

    // Skip empty sheets
    if (jsonData.length === 0) {
      sheets.push({ name: sheetName, headers: [], rows: [] });
      continue;
    }

    // Auto-detect headers from the first row's keys
    const headers = Object.keys(jsonData[0]);

    // Filter out completely empty rows
    const rows = jsonData.filter((row) =>
      Object.values(row).some(
        (v) => v !== null && v !== undefined && String(v).trim() !== ""
      )
    );

    // Normalize date values
    const normalizedRows = rows.map((row) => {
      const normalized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) {
        if (value instanceof Date) {
          normalized[key] = formatDate(value);
        } else if (typeof value === "string") {
          // Try to parse Korean date formats like "2024년 3월 15일"
          const koreanDateMatch = value.match(
            /(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/
          );
          if (koreanDateMatch) {
            const [, y, m, d] = koreanDateMatch;
            normalized[key] = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
          } else {
            normalized[key] = value.trim();
          }
        } else {
          normalized[key] = value;
        }
      }
      return normalized;
    });

    sheets.push({ name: sheetName, headers, rows: normalizedRows });
  }

  return sheets;
}

/**
 * Generate an Excel file buffer from data array.
 */
export function generateExcelFile(
  data: Record<string, unknown>[],
  sheetName: string = "Sheet1"
): Buffer {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(data);

  // Auto-size columns
  if (data.length > 0) {
    const colWidths = Object.keys(data[0]).map((key) => {
      const maxLen = Math.max(
        getStringWidth(key),
        ...data.map((row) => getStringWidth(String(row[key] ?? "")))
      );
      return { wch: Math.min(maxLen + 2, 50) };
    });
    worksheet["!cols"] = colWidths;
  }

  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const buf = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  return Buffer.from(buf);
}

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Approximate display width considering Korean characters (width 2).
 */
function getStringWidth(str: string): number {
  let width = 0;
  for (const char of str) {
    // CJK characters take roughly 2 columns
    if (char.charCodeAt(0) > 0x7f) {
      width += 2;
    } else {
      width += 1;
    }
  }
  return width;
}

// ─── Column name mapping helpers ───

const CUSTOMER_COLUMN_MAP: Record<string, string> = {
  이름: "name",
  성명: "name",
  고객명: "name",
  연락처: "phone",
  전화: "phone",
  전화번호: "phone",
  핸드폰: "phone",
  휴대폰: "phone",
  주소: "address",
  배송지: "address",
  카톡닉네임: "alias",
  "카톡 닉네임": "alias",
  닉네임: "alias",
  카카오톡: "alias",
  메모: "memo",
  비고: "memo",
};

const DEPOSIT_COLUMN_MAP: Record<string, string> = {
  고객명: "customerName",
  고객: "customerName",
  이름: "customerName",
  성명: "customerName",
  구분: "type",
  유형: "type",
  타입: "type",
  금액: "amount",
  설명: "description",
  내용: "description",
  메모: "description",
  비고: "description",
};

const DEPOSIT_TYPE_MAP: Record<string, string> = {
  충전: "DEPOSIT",
  입금: "DEPOSIT",
  예치금충전: "DEPOSIT",
  "예치금 충전": "DEPOSIT",
  차감: "WITHDRAW",
  출금: "WITHDRAW",
  사용: "WITHDRAW",
  환불: "REFUND",
  조정: "ADJUSTMENT",
};

/**
 * Map a row's Korean column names to internal field names.
 */
export function mapColumns(
  row: Record<string, unknown>,
  columnMap: Record<string, string>
): Record<string, unknown> {
  const mapped: Record<string, unknown> = {};
  for (const [header, value] of Object.entries(row)) {
    const trimmedHeader = header.trim();
    const fieldName = columnMap[trimmedHeader] || trimmedHeader;
    mapped[fieldName] = value;
  }
  return mapped;
}

export { CUSTOMER_COLUMN_MAP, DEPOSIT_COLUMN_MAP, DEPOSIT_TYPE_MAP };
