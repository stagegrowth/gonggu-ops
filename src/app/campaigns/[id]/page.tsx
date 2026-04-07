import { prisma } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import StatusActions from "./status-actions";
import { computeUnpaid } from "@/lib/services/campaign.service";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  DRAFT: { label: "준비", color: "bg-gray-100 text-gray-700" },
  ACTIVE: { label: "진행중", color: "bg-green-100 text-green-700" },
  CLOSED: { label: "마감", color: "bg-amber-100 text-amber-700" },
  SETTLED: { label: "정산완료", color: "bg-blue-100 text-blue-700" },
};

const ORDER_STATUS_MAP: Record<string, { label: string; className: string }> = {
  PENDING: { label: "접수", className: "bg-yellow-100 text-yellow-800" },
  CONFIRMED: { label: "확인", className: "bg-blue-100 text-blue-800" },
  PAID: { label: "입금완료", className: "bg-green-100 text-green-800" },
  PREPARING: { label: "배송준비", className: "bg-purple-100 text-purple-800" },
  SHIPPING: { label: "배송중", className: "bg-indigo-100 text-indigo-800" },
  COMPLETED: { label: "완료", className: "bg-gray-100 text-gray-800" },
  CANCELLED: { label: "취소", className: "bg-red-100 text-red-800" },
};

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      products: { include: { options: true } },
      orders: {
        include: {
          customer: true,
          items: { include: { product: true, option: true } },
          payments: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!campaign) notFound();

  const status = STATUS_MAP[campaign.status] || STATUS_MAP.DRAFT;

  // 집계
  const orders = campaign.orders;
  const totalOrders = orders.length;
  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
  const totalRevenue = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
  // SoT: computeUnpaid (주문총액 - CONFIRMED 결제합, 취소주문 제외)
  const unpaidRevenue = computeUnpaid(campaign);
  const paidRevenue = totalRevenue - unpaidRevenue;
  const uniqueCustomers = new Set(activeOrders.map((o) => o.customerId)).size;

  // 상태별 카운트
  const statusCounts: Record<string, number> = {};
  for (const o of orders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
  }

  // 상품별 수량/매출 집계
  type ProductAgg = {
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    revenue: number;
  };
  const productAgg = new Map<string, ProductAgg>();
  for (const o of activeOrders) {
    for (const item of o.items) {
      const cur = productAgg.get(item.productId) || {
        productId: item.productId,
        name: item.product.name,
        unit: item.product.unit,
        quantity: 0,
        revenue: 0,
      };
      cur.quantity += item.quantity;
      cur.revenue += item.subtotal;
      productAgg.set(item.productId, cur);
    }
  }
  const productRows = Array.from(productAgg.values()).sort(
    (a, b) => b.quantity - a.quantity
  );

  // 결제 집계
  const confirmedPayments = orders
    .flatMap((o) => o.payments)
    .filter((p) => p.status === "CONFIRMED");
  const confirmedPaymentTotal = confirmedPayments.reduce(
    (s, p) => s + p.amount,
    0
  );

  return (
    <div>
      {/* 헤더 */}
      <div className="mb-6">
        <Link
          href="/campaigns"
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          ← 공동구매 목록
        </Link>
        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold">{campaign.title}</h2>
            <span className={`badge ${status.color}`}>{status.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <StatusActions
              campaignId={campaign.id}
              status={campaign.status}
              unpaid={unpaidRevenue}
            />
            <Link
              href={`/campaigns/${campaign.id}/settlement`}
              className="btn-secondary text-sm"
            >
              정산 리포트
            </Link>
          </div>
        </div>
        {campaign.description && (
          <p className="text-sm text-gray-600 mt-1">{campaign.description}</p>
        )}
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <SummaryCard title="총 주문" value={`${totalOrders}건`} color="blue" />
        <SummaryCard
          title="참여 고객"
          value={`${uniqueCustomers}명`}
          color="purple"
        />
        <SummaryCard
          title="총 매출(취소제외)"
          value={`${totalRevenue.toLocaleString()}원`}
          color="green"
        />
        <SummaryCard
          title="미입금 잔액"
          value={`${unpaidRevenue.toLocaleString()}원`}
          color={unpaidRevenue > 0 ? "orange" : "gray"}
        />
      </div>

      <div className="grid grid-cols-2 gap-6 mb-8">
        {/* 상태별 분포 */}
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">주문 상태별</h3>
          {totalOrders === 0 ? (
            <p className="text-sm text-gray-500">주문이 없습니다.</p>
          ) : (
            <div className="space-y-2">
              {Object.entries(ORDER_STATUS_MAP).map(([key, info]) => {
                const count = statusCounts[key] || 0;
                if (count === 0) return null;
                const pct = Math.round((count / totalOrders) * 100);
                return (
                  <div key={key} className="flex items-center gap-3 text-sm">
                    <span className={`badge ${info.className} w-20 text-center`}>
                      {info.label}
                    </span>
                    <div className="flex-1 bg-gray-100 rounded h-2 overflow-hidden">
                      <div
                        className="bg-blue-500 h-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-gray-600 w-16 text-right">
                      {count}건 ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 입금 현황 */}
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">입금 현황</h3>
          <dl className="space-y-2 text-sm">
            <Row label="총 매출(취소제외)" value={`${totalRevenue.toLocaleString()}원`} />
            <Row
              label="입금 완료(주문 기준)"
              value={`${paidRevenue.toLocaleString()}원`}
              highlight="green"
            />
            <Row
              label="미입금"
              value={`${unpaidRevenue.toLocaleString()}원`}
              highlight={unpaidRevenue > 0 ? "orange" : undefined}
            />
            <div className="border-t pt-2 mt-2" />
            <Row
              label="확인된 결제 합계"
              value={`${confirmedPaymentTotal.toLocaleString()}원`}
            />
            <Row label="확인된 결제 건수" value={`${confirmedPayments.length}건`} />
          </dl>
        </div>
      </div>

      {/* 상품별 집계 */}
      <div className="card mb-8">
        <h3 className="text-lg font-semibold mb-4">상품별 집계</h3>
        {productRows.length === 0 ? (
          <p className="text-sm text-gray-500">집계할 주문이 없습니다.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-2 font-medium text-gray-600">상품</th>
                <th className="pb-2 font-medium text-gray-600 text-right">수량</th>
                <th className="pb-2 font-medium text-gray-600 text-right">매출</th>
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
      </div>

      {/* 주문 목록 */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">주문 목록 ({totalOrders}건)</h3>
        {totalOrders === 0 ? (
          <p className="text-sm text-gray-500">주문이 없습니다.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-2 font-medium text-gray-600">주문번호</th>
                <th className="pb-2 font-medium text-gray-600">고객</th>
                <th className="pb-2 font-medium text-gray-600">상품</th>
                <th className="pb-2 font-medium text-gray-600 text-right">금액</th>
                <th className="pb-2 font-medium text-gray-600">상태</th>
                <th className="pb-2 font-medium text-gray-600">생성일</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const info =
                  ORDER_STATUS_MAP[o.status] || {
                    label: o.status,
                    className: "bg-gray-100 text-gray-800",
                  };
                const itemsLabel = o.items
                  .map(
                    (it) =>
                      `${it.product.name}${it.option ? `(${it.option.name})` : ""} ×${it.quantity}`
                  )
                  .join(", ");
                return (
                  <tr key={o.id} className="border-b border-gray-100">
                    <td className="py-2">
                      <Link
                        href={`/orders?focus=${o.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="py-2">{o.customer.name}</td>
                    <td className="py-2 text-gray-700">{itemsLabel || "-"}</td>
                    <td className="py-2 text-right">
                      {o.totalAmount.toLocaleString()}원
                    </td>
                    <td className="py-2">
                      <span className={`badge ${info.className}`}>
                        {info.label}
                      </span>
                    </td>
                    <td className="py-2 text-gray-500">
                      {new Date(o.createdAt).toLocaleDateString("ko-KR")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  color,
}: {
  title: string;
  value: string;
  color: string;
}) {
  const colorMap: Record<string, string> = {
    blue: "text-blue-700",
    green: "text-green-700",
    purple: "text-purple-700",
    orange: "text-orange-700",
    gray: "text-gray-700",
  };
  return (
    <div className="card">
      <p className="text-sm text-gray-600 mb-1">{title}</p>
      <p className={`text-2xl font-bold ${colorMap[color] || colorMap.gray}`}>
        {value}
      </p>
    </div>
  );
}

function Row({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: "green" | "orange";
}) {
  const colorMap = {
    green: "text-green-700 font-semibold",
    orange: "text-orange-700 font-semibold",
  };
  return (
    <div className="flex justify-between">
      <dt className="text-gray-600">{label}</dt>
      <dd className={highlight ? colorMap[highlight] : "text-gray-900"}>
        {value}
      </dd>
    </div>
  );
}
