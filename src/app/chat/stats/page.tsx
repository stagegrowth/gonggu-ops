import { prisma } from "@/lib/db";
import Link from "next/link";

const INTENT_LABELS: Record<string, { label: string; color: string }> = {
  ORDER: { label: "주문", color: "bg-blue-100 text-blue-800" },
  CHANGE: { label: "변경", color: "bg-yellow-100 text-yellow-800" },
  CANCEL: { label: "취소", color: "bg-red-100 text-red-800" },
  PAYMENT: { label: "입금", color: "bg-green-100 text-green-800" },
  INQUIRY: { label: "문의", color: "bg-purple-100 text-purple-800" },
  CHAT: { label: "잡담", color: "bg-gray-100 text-gray-700" },
  UNKNOWN: { label: "미분류", color: "bg-gray-200 text-gray-800" },
};

const REVIEW_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  PENDING: { label: "대기", color: "bg-yellow-100 text-yellow-800" },
  APPROVED: { label: "승인", color: "bg-green-100 text-green-800" },
  MODIFIED: { label: "수정", color: "bg-blue-100 text-blue-800" },
  REJECTED: { label: "거부", color: "bg-red-100 text-red-800" },
};

// confidence 히스토그램 구간
const BINS = [
  { label: "0.0~0.2", min: 0, max: 0.2 },
  { label: "0.2~0.4", min: 0.2, max: 0.4 },
  { label: "0.4~0.6", min: 0.4, max: 0.6 },
  { label: "0.6~0.8", min: 0.6, max: 0.8 },
  { label: "0.8~1.0", min: 0.8, max: 1.0001 },
];

export default async function ChatStatsPage() {
  const [
    totalMessages,
    totalIntents,
    intents,
    reviewCounts,
    parserVersions,
    recentUploads,
  ] = await Promise.all([
    prisma.chatMessage.count(),
    prisma.parsedIntent.count(),
    prisma.parsedIntent.findMany({
      select: { intentType: true, confidence: true, parserVersion: true },
    }),
    prisma.reviewTask.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.parsedIntent.groupBy({
      by: ["parserVersion"],
      _count: { _all: true },
    }),
    prisma.chatUpload.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: {
        campaign: { select: { title: true } },
        _count: { select: { messages: true } },
      },
    }),
  ]);

  // intentType 카운트 + 평균 confidence
  type IntentAgg = { count: number; sumConf: number };
  const intentMap = new Map<string, IntentAgg>();
  for (const i of intents) {
    const cur = intentMap.get(i.intentType) || { count: 0, sumConf: 0 };
    cur.count += 1;
    cur.sumConf += i.confidence;
    intentMap.set(i.intentType, cur);
  }
  const intentRows = Object.keys(INTENT_LABELS)
    .map((key) => {
      const agg = intentMap.get(key) || { count: 0, sumConf: 0 };
      return {
        type: key,
        count: agg.count,
        avgConfidence: agg.count > 0 ? agg.sumConf / agg.count : 0,
        share: totalIntents > 0 ? agg.count / totalIntents : 0,
      };
    })
    .sort((a, b) => b.count - a.count);

  // confidence 히스토그램
  const histogram = BINS.map((bin) => ({
    ...bin,
    count: intents.filter((i) => i.confidence >= bin.min && i.confidence < bin.max)
      .length,
  }));
  const histMax = Math.max(...histogram.map((h) => h.count), 1);
  const overallAvg =
    intents.length > 0
      ? intents.reduce((s, i) => s + i.confidence, 0) / intents.length
      : 0;
  const lowConfidence = intents.filter((i) => i.confidence < 0.6).length;

  // review 상태 맵
  const reviewMap: Record<string, number> = {};
  for (const r of reviewCounts) reviewMap[r.status] = r._count._all;
  const totalReviews = Object.values(reviewMap).reduce((s, v) => s + v, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">파서 분류 통계</h2>
        <div className="flex gap-2">
          <Link href="/chat/upload" className="btn-secondary text-sm">
            대화 업로드
          </Link>
          <Link href="/chat/review" className="btn-primary text-sm">
            검수 큐
          </Link>
        </div>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <Metric label="누적 메시지" value={`${totalMessages.toLocaleString()}건`} />
        <Metric label="파싱 시도" value={`${totalIntents.toLocaleString()}건`} />
        <Metric
          label="평균 confidence"
          value={overallAvg.toFixed(3)}
          highlight={overallAvg >= 0.7 ? "green" : "orange"}
        />
        <Metric
          label="저신뢰(<0.6)"
          value={`${lowConfidence}건`}
          highlight={lowConfidence > 0 ? "orange" : "gray"}
        />
      </div>

      {totalIntents === 0 ? (
        <div className="card text-center py-12 text-gray-500">
          아직 파싱된 데이터가 없습니다. 대화 업로드부터 시작해 보세요.
        </div>
      ) : (
        <>
          {/* intentType 분포 */}
          <section className="card mb-6">
            <h3 className="text-lg font-semibold mb-4">의도 분류 분포</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-200">
                  <th className="pb-2 font-medium text-gray-600">의도</th>
                  <th className="pb-2 font-medium text-gray-600 text-right">
                    건수
                  </th>
                  <th className="pb-2 font-medium text-gray-600 text-right">
                    비율
                  </th>
                  <th className="pb-2 font-medium text-gray-600 text-right">
                    평균 conf.
                  </th>
                  <th className="pb-2 font-medium text-gray-600 w-1/3"></th>
                </tr>
              </thead>
              <tbody>
                {intentRows.map((row) => {
                  const info = INTENT_LABELS[row.type];
                  const pct = row.share * 100;
                  return (
                    <tr key={row.type} className="border-b border-gray-100">
                      <td className="py-2">
                        <span className={`badge ${info.color}`}>
                          {info.label}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        {row.count.toLocaleString()}
                      </td>
                      <td className="py-2 text-right text-gray-600">
                        {pct.toFixed(1)}%
                      </td>
                      <td className="py-2 text-right">
                        <span
                          className={
                            row.avgConfidence >= 0.7
                              ? "text-green-700"
                              : row.avgConfidence >= 0.5
                                ? "text-yellow-700"
                                : "text-red-700"
                          }
                        >
                          {row.avgConfidence.toFixed(3)}
                        </span>
                      </td>
                      <td className="py-2">
                        <div className="bg-gray-100 rounded h-2 overflow-hidden">
                          <div
                            className="bg-blue-500 h-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* confidence 히스토그램 */}
          <div className="grid grid-cols-2 gap-6 mb-6">
            <section className="card">
              <h3 className="text-lg font-semibold mb-4">
                Confidence 분포
              </h3>
              <div className="space-y-2">
                {histogram.map((h) => {
                  const pct = (h.count / histMax) * 100;
                  return (
                    <div key={h.label} className="flex items-center gap-3 text-sm">
                      <span className="w-16 text-gray-600">{h.label}</span>
                      <div className="flex-1 bg-gray-100 rounded h-3 overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-12 text-right text-gray-700">
                        {h.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 검수 진행 */}
            <section className="card">
              <h3 className="text-lg font-semibold mb-4">검수 진행 상황</h3>
              {totalReviews === 0 ? (
                <p className="text-sm text-gray-500">검수 작업이 없습니다.</p>
              ) : (
                <table className="w-full text-sm">
                  <tbody>
                    {Object.entries(REVIEW_STATUS_LABELS).map(([key, info]) => {
                      const count = reviewMap[key] || 0;
                      const pct =
                        totalReviews > 0
                          ? Math.round((count / totalReviews) * 100)
                          : 0;
                      return (
                        <tr key={key} className="border-b border-gray-100">
                          <td className="py-2">
                            <span className={`badge ${info.color}`}>
                              {info.label}
                            </span>
                          </td>
                          <td className="py-2 text-right">{count}건</td>
                          <td className="py-2 text-right text-gray-500">
                            {pct}%
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="font-semibold">
                      <td className="py-2">합계</td>
                      <td className="py-2 text-right">{totalReviews}건</td>
                      <td className="py-2"></td>
                    </tr>
                  </tbody>
                </table>
              )}
            </section>
          </div>

          {/* 파서 버전 */}
          {parserVersions.length > 0 && (
            <section className="card mb-6">
              <h3 className="text-lg font-semibold mb-4">파서 버전별</h3>
              <table className="w-full text-sm">
                <tbody>
                  {parserVersions.map((v) => (
                    <tr
                      key={v.parserVersion}
                      className="border-b border-gray-100"
                    >
                      <td className="py-2 font-mono text-xs">
                        {v.parserVersion}
                      </td>
                      <td className="py-2 text-right">
                        {v._count._all.toLocaleString()}건
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}

      {/* 최근 업로드 */}
      <section className="card">
        <h3 className="text-lg font-semibold mb-4">최근 업로드</h3>
        {recentUploads.length === 0 ? (
          <p className="text-sm text-gray-500">업로드 내역이 없습니다.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-2 font-medium text-gray-600">파일명</th>
                <th className="pb-2 font-medium text-gray-600">캠페인</th>
                <th className="pb-2 font-medium text-gray-600">상태</th>
                <th className="pb-2 font-medium text-gray-600 text-right">
                  메시지
                </th>
                <th className="pb-2 font-medium text-gray-600">업로드일</th>
              </tr>
            </thead>
            <tbody>
              {recentUploads.map((u) => (
                <tr key={u.id} className="border-b border-gray-100">
                  <td className="py-2 truncate max-w-xs">{u.filename}</td>
                  <td className="py-2 text-gray-600">
                    {u.campaign?.title || "-"}
                  </td>
                  <td className="py-2 text-xs text-gray-500">{u.status}</td>
                  <td className="py-2 text-right">
                    {u._count.messages.toLocaleString()}건
                  </td>
                  <td className="py-2 text-gray-500 text-xs">
                    {new Date(u.createdAt).toLocaleString("ko-KR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: "green" | "orange" | "gray";
}) {
  const colorMap = {
    green: "text-green-700",
    orange: "text-orange-700",
    gray: "text-gray-700",
  };
  return (
    <div className="card">
      <p className="text-sm text-gray-600 mb-1">{label}</p>
      <p
        className={`text-2xl font-bold ${highlight ? colorMap[highlight] : "text-gray-900"}`}
      >
        {value}
      </p>
    </div>
  );
}
