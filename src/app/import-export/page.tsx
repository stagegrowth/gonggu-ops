"use client";

import { useState, useEffect, useCallback } from "react";

interface ImportResult {
  importType: string;
  total: number;
  success: number;
  skipped: number;
  errorCount: number;
  errors: Array<{ row: number; message: string }>;
}

interface Campaign {
  id: string;
  title: string;
  status: string;
}

const IMPORT_TYPES = [
  { value: "customers", label: "고객" },
  { value: "orders", label: "주문" },
  { value: "deposits", label: "예치금" },
] as const;

const EXPORT_TYPES = [
  { value: "orders", label: "주문목록" },
  { value: "customers", label: "고객목록" },
  { value: "deposits", label: "예치금내역" },
  { value: "settlement", label: "캠페인정산" },
] as const;

export default function ImportExportPage() {
  // Import state
  const [importType, setImportType] = useState<string>("customers");
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Export state
  const [exportType, setExportType] = useState<string>("orders");
  const [campaignId, setCampaignId] = useState<string>("");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadCampaigns = useCallback(async () => {
    try {
      const res = await fetch("/api/campaigns");
      if (res.ok) {
        setCampaigns(await res.json());
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setImporting(true);
    setImportResult(null);
    setImportError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("importType", importType);

      const res = await fetch("/api/import-export", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setImportError(data.error || "가져오기 실패");
      } else {
        setImportResult(data);
      }
    } catch {
      setImportError("네트워크 오류가 발생했습니다.");
    } finally {
      setImporting(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setExportError(null);

    try {
      const params = new URLSearchParams({ type: exportType });
      if (campaignId) {
        params.set("campaignId", campaignId);
      }

      const res = await fetch(`/api/import-export?${params.toString()}`);

      if (!res.ok) {
        const data = await res.json();
        setExportError(data.error || "내보내기 실패");
        return;
      }

      // Download the file
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = disposition.match(/filename\*?=(?:UTF-8'')?([^;\s]+)/);
      const filename = filenameMatch
        ? decodeURIComponent(filenameMatch[1])
        : "export.xlsx";

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setExportError("네트워크 오류가 발생했습니다.");
    } finally {
      setExporting(false);
    }
  }

  const showCampaignFilter =
    exportType === "orders" || exportType === "settlement";

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">엑셀 관리</h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Import Section */}
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">가져오기 (Import)</h3>
          <form onSubmit={handleImport} className="space-y-4">
            <div>
              <label className="label">데이터 유형</label>
              <select
                className="input"
                value={importType}
                onChange={(e) => setImportType(e.target.value)}
              >
                {IMPORT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">파일 선택 (.xlsx, .csv)</label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
            </div>

            {importType === "customers" && (
              <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
                <p className="font-medium mb-1">지원 컬럼명:</p>
                <p>이름(필수), 연락처/전화, 주소, 카톡닉네임/닉네임, 메모</p>
              </div>
            )}

            {importType === "deposits" && (
              <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
                <p className="font-medium mb-1">지원 컬럼명:</p>
                <p>고객명(필수), 구분(충전/차감/환불/조정), 금액(필수), 설명</p>
              </div>
            )}

            <button
              type="submit"
              disabled={!file || importing}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {importing ? "처리 중..." : "가져오기"}
            </button>
          </form>

          {/* Import Results */}
          {importError && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {importError}
            </div>
          )}

          {importResult && (
            <div className="mt-4 space-y-3">
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm">
                <p className="font-medium text-green-800">가져오기 완료</p>
                <div className="mt-1 text-green-700 space-y-0.5">
                  <p>전체: {importResult.total}건</p>
                  <p>성공: {importResult.success}건</p>
                  {importResult.skipped > 0 && (
                    <p>건너뜀 (중복): {importResult.skipped}건</p>
                  )}
                  {importResult.errorCount > 0 && (
                    <p className="text-red-600">
                      오류: {importResult.errorCount}건
                    </p>
                  )}
                </div>
              </div>

              {importResult.errors.length > 0 && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
                  <p className="font-medium text-yellow-800 mb-1">
                    오류 상세 (최대 50건)
                  </p>
                  <div className="max-h-40 overflow-y-auto space-y-0.5 text-yellow-700">
                    {importResult.errors.map((err, idx) => (
                      <p key={idx}>
                        행 {err.row}: {err.message}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Export Section */}
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">내보내기 (Export)</h3>
          <div className="space-y-4">
            <div>
              <label className="label">데이터 유형</label>
              <select
                className="input"
                value={exportType}
                onChange={(e) => {
                  setExportType(e.target.value);
                  if (
                    e.target.value !== "orders" &&
                    e.target.value !== "settlement"
                  ) {
                    setCampaignId("");
                  }
                }}
              >
                {EXPORT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {showCampaignFilter && (
              <div>
                <label className="label">
                  캠페인 {exportType === "settlement" ? "(필수)" : "(선택)"}
                </label>
                <select
                  className="input"
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                >
                  <option value="">
                    {exportType === "settlement"
                      ? "캠페인을 선택하세요"
                      : "전체"}
                  </option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} [{c.status}]
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={handleExport}
              disabled={
                exporting ||
                (exportType === "settlement" && !campaignId)
              }
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exporting ? "생성 중..." : "다운로드"}
            </button>

            {exportError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {exportError}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
