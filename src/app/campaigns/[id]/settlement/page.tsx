import { getCampaignSettlement } from "@/lib/services/settlement.service";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "./print-button";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "접수",
  CONFIRMED: "확인",
  PAID: "입금완료",
  PREPARING: "배송준비",
  SHIPPING: "배송중",
  COMPLETED: "완료",
  CANCELLED: "취소",
};

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: "계좌이체",
  DEPOSIT: "예치금",
  CASH: "현금",
  OTHER: "기타",
};

export default async function SettlementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getCampaignSettlement(id);
  if (!data) notFound();

  const { campaign, summary, methodTotals, statusCounts, customerRows, productRows } =
    data;

  return (
    <div className="max-w-5xl">
      {/* 헤더 */}
      <div className="mb-6 print:mb-2">
        <Link
          href={`/campaigns/${campaign.id}`}
          className="text-sm text-gray-500 hover:text-gray-700 print:hidden"
        >
          ← 캠페인 상세
        </Link>
        <div className="flex items-center justify-between mt-2">
          <div>
            <h2 className="text-2xl font-bold">{campaign.title} 정산 리포트</h2>
            <p className="text-sm text-gray-500 mt-1">
              생성일 {new Date().toLocaleString("ko-KR")}
            </p>
          </div>
          <PrintButton />
        </div>
      </div>

      {/* 요약 */}
      <section className="card mb-6">
        <h3 className="text-lg font-semibold mb-4">요약</h3>
        <div className="grid grid-cols-4 gap-4">
          <Metric label="총 주문" value={`${summary.orderCount}건`} />
          <Metric
            label="유효 주문"
            value={`${summary.activeOrderCount}건`}
            sub={`취소 ${summary.cancelledOrderCount}건`}
          />
          <Metric label="참여 고객" value={`${summary.uniqueCustomers}명`} />
          <Metric
            label="회수율"
            value={`${(summary.collectionRate * 100).toFixed(1)}%`}
            highlight={summary.collectionRate >= 1 ? "green" : "orange"}
          />
        </div>
        <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-gray-200">
          <Metric
            label="총 매출(취소제외)"
            value={`${summary.grossRevenue.toLocaleString()}원`}
            highlight="blue"
          />
          <Metric
            label="수금 완료"
            value={`${summary.collectedRevenue.toLocaleString()}원`}
            highlight="green"
          />
          <Metric
            label="미수금"
            value={`${summary.unpaidRevenue.toLocaleString()}원`}
            highlight={summary.unpaidRevenue > 0 ? "orange" : "gray"}
          />
          <Metric
            label="취소 금액"
            value={`${summary.cancelledAmount.toLocaleString()}원`}
          />
        </div>
      </section>

      {/* 결제 방법별 + 상태별 */}
      <div className="grid grid-cols-2 gap-6 mb-6">
        <section className="card">
          <h3 className="text-lg font-semibold mb-4">결제 방법별 수금</h3>
          {Object.keys(methodTotals).length === 0 ? (
            <p className="text-sm text-gray-500">확인된 결제가 없습니다.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {Object.entries(methodTotals).map(([method, total]) => (
                  <tr key={method} className="border-b border-gray-100">
                    <td className="py-2">{METHOD_LABELS[method] || method}</td>
                    <td className="py-2 text-right">
                      {total.toLocaleString()}원
                    </td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="py-2">합계</td>
                  <td className="py-2 text-right">
                    {summary.collectedRevenue.toLocaleString()}원
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <h3 className="text-lg font-semibold mb-4">주문 상태별</h3>
          <table className="w-full text-sm">
            <tbody>
              {Object.entries(statusCounts).map(([s, count]) => (
                <tr key={s} className="border-b border-gray-100">
                  <td className="py-2">{STATUS_LABELS[s] || s}</td>
                  <td className="py-2 text-right">{count}건</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {/* 상품별 */}
      <section className="card mb-6">
        <h3 className="text-lg font-semibold mb-4">상품별 집계</h3>
        {productRows.length === 0 ? (
          <p className="text-sm text-gray-500">집계할 데이터가 없습니다.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-2 font-medium text-gray-600">상품</th>
                <th className="pb-2 font-medium text-gray-600 text-right">
                  수량
                </th>
                <th className="pb-2 font-medium text-gray-600 text-right">
                  매출
                </th>
              </tr>
            </thead>
            <tbody>
              {productRows.map((p) => (
                <tr key={p.productId} className="border-b border-gray-100">
                  <td className="py-2">{p.name}</td>
                  <td className="py-2 text-right">
                    {p.quantity.toLocaleString()} {p.unit}
                  </td>
                  <td className="py-2 text-right">
                    {p.revenue.toLocaleString()}원
                  </td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">합계</td>
                <td className="py-2 text-right">
                  {productRows
                    .reduce((s, p) => s + p.quantity, 0)
                    .toLocaleString()}
                </td>
                <td className="py-2 text-right">
                  {productRows
                    .reduce((s, p) => s + p.revenue, 0)
                    .toLocaleString()}
                  원
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </section>

      {/* 고객별 명세 */}
      <section className="card mb-6">
        <h3 className="text-lg font-semibold mb-4">
          고객별 명세 ({customerRows.length}명)
        </h3>
        {customerRows.length === 0 ? (
          <p className="text-sm text-gray-500">명세할 고객이 없습니다.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-2 font-medium text-gray-600">고객</th>
                <th className="pb-2 font-medium text-gray-600">연락처</th>
                <th className="pb-2 font-medium text-gray-600 text-right">
                  주문 건
                </th>
                <th className="pb-2 font-medium text-gray-600 text-right">
                  주문액
                </th>
                <th className="pb-2 font-medium text-gray-600 text-right">
                  수금
                </th>
                <th className="pb-2 font-medium text-gray-600 text-right">
                  미수
                </th>
                <th className="pb-2 font-medium text-gray-600">상태</th>
              </tr>
            </thead>
            <tbody>
              {customerRows.map((r) => (
                <tr key={r.customerId} className="border-b border-gray-100">
                  <td className="py-2">{r.name}</td>
                  <td className="py-2 text-gray-500 text-xs">
                    {r.phone || "-"}
                  </td>
                  <td className="py-2 text-right">{r.orderCount}건</td>
                  <td className="py-2 text-right">
                    {r.orderAmount.toLocaleString()}원
                  </td>
                  <td className="py-2 text-right text-gray-700">
                    {r.paidAmount.toLocaleString()}원
                  </td>
                  <td
                    className={`py-2 text-right ${r.remaining > 0 ? "text-orange-700 font-semibold" : "text-gray-400"}`}
                  >
                    {r.remaining.toLocaleString()}원
                  </td>
                  <td className="py-2">
                    {r.fullyPaid ? (
                      <span className="badge bg-green-100 text-green-800">
                        완료
                      </span>
                    ) : (
                      <span className="badge bg-orange-100 text-orange-800">
                        미수
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2" colSpan={2}>
                  합계
                </td>
                <td className="py-2 text-right">
                  {customerRows.reduce((s, r) => s + r.orderCount, 0)}건
                </td>
                <td className="py-2 text-right">
                  {summary.grossRevenue.toLocaleString()}원
                </td>
                <td className="py-2 text-right">
                  {summary.collectedRevenue.toLocaleString()}원
                </td>
                <td className="py-2 text-right">
                  {summary.unpaidRevenue.toLocaleString()}원
                </td>
                <td className="py-2"></td>
              </tr>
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
  sub,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: "green" | "orange" | "blue" | "gray";
}) {
  const colorMap = {
    green: "text-green-700",
    orange: "text-orange-700",
    blue: "text-blue-700",
    gray: "text-gray-700",
  };
  return (
    <div>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p
        className={`text-xl font-bold ${highlight ? colorMap[highlight] : "text-gray-900"}`}
      >
        {value}
      </p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}
