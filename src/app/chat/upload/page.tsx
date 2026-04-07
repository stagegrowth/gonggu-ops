"use client";

import { useState } from "react";

export default function ChatUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [textInput, setTextInput] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [uploadType, setUploadType] = useState<"ORDER_PARSE" | "ANALYSIS">(
    "ORDER_PARSE"
  );
  const [result, setResult] = useState<{
    uploadId: string;
    totalMessages: number;
    savedMessages: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [campaigns, setCampaigns] = useState<
    Array<{ id: string; title: string }>
  >([]);

  // 캠페인 목록 로드
  useState(() => {
    fetch("/api/campaigns")
      .then((r) => r.json())
      .then((data) => setCampaigns(data))
      .catch(() => {});
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      let content = textInput;

      if (file) {
        content = await file.text();
      }

      if (!content.trim()) {
        setError("대화 내용을 입력하거나 파일을 선택해주세요.");
        setLoading(false);
        return;
      }

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file?.name || "manual-input.txt",
          rawContent: content,
          uploadType,
          campaignId: campaignId || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "업로드 실패");
      }

      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "알 수 없는 오류");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">카카오톡 대화 업로드</h2>

      <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
        {/* 업로드 유형 */}
        <div>
          <label className="label">업로드 목적</label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                value="ORDER_PARSE"
                checked={uploadType === "ORDER_PARSE"}
                onChange={(e) =>
                  setUploadType(e.target.value as "ORDER_PARSE" | "ANALYSIS")
                }
              />
              <span className="text-sm">주문 파싱</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                value="ANALYSIS"
                checked={uploadType === "ANALYSIS"}
                onChange={(e) =>
                  setUploadType(e.target.value as "ORDER_PARSE" | "ANALYSIS")
                }
              />
              <span className="text-sm">대화 분석 (라벨링)</span>
            </label>
          </div>
        </div>

        {/* 캠페인 선택 */}
        <div>
          <label className="label">연결할 공동구매 (선택)</label>
          <select
            className="input"
            value={campaignId}
            onChange={(e) => setCampaignId(e.target.value)}
          >
            <option value="">선택 안 함</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-500 mt-1">
            캠페인을 선택하면 해당 상품명으로 매칭 정확도가 높아집니다.
          </p>
        </div>

        {/* 파일 업로드 */}
        <div>
          <label className="label">파일 업로드</label>
          <input
            type="file"
            accept=".txt,.csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="input"
          />
          <p className="text-xs text-gray-500 mt-1">
            카카오톡 &gt; 대화방 &gt; 대화 내보내기에서 받은 txt 파일
          </p>
        </div>

        {/* 또는 텍스트 직접 입력 */}
        <div>
          <label className="label">또는 대화 내용 직접 붙여넣기</label>
          <textarea
            className="input h-48 font-mono text-xs"
            placeholder={`카카오톡 대화를 여기에 붙여넣으세요...\n\n예시:\n--------------- 2024년 3월 15일 금요일 ---------------\n[홍길동] [오후 2:30] 사과 2박스 주문합니다\n[김영희] [오후 2:35] 저도 사과 1박스요`}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? "처리 중..." : "업로드 및 파싱"}
        </button>
      </form>

      {/* 에러 */}
      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* 결과 */}
      {result && (
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg text-sm">
          <p className="font-medium text-green-800">업로드 완료!</p>
          <p className="text-green-700 mt-1">
            전체 메시지: {result.totalMessages}개 / 저장 (신규):{" "}
            {result.savedMessages}개
          </p>
          <a
            href="/chat/review"
            className="inline-block mt-2 text-blue-600 hover:underline"
          >
            검수 큐에서 확인하기 →
          </a>
        </div>
      )}
    </div>
  );
}
