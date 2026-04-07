import { prisma } from "@/lib/db";
import Link from "next/link";

export default async function DashboardPage() {
  const [
    campaignCount,
    orderCount,
    customerCount,
    pendingReviewCount,
    recentOrders,
  ] = await Promise.all([
    prisma.campaign.count({ where: { status: "ACTIVE" } }),
    prisma.order.count(),
    prisma.customer.count(),
    prisma.reviewTask.count({ where: { status: "PENDING" } }),
    prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { customer: true, campaign: true },
    }),
  ]);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">대시보드</h2>

      {/* 요약 카드 */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <SummaryCard
          title="진행 중 공구"
          value={campaignCount}
          href="/campaigns"
          color="blue"
        />
        <SummaryCard
          title="총 주문"
          value={orderCount}
          href="/orders"
          color="green"
        />
        <SummaryCard
          title="등록 고객"
          value={customerCount}
          href="/customers"
          color="purple"
        />
        <SummaryCard
          title="검수 대기"
          value={pendingReviewCount}
          href="/chat/review"
          color="orange"
        />
      </div>

      {/* 빠른 액션 */}
      <div className="card mb-8">
        <h3 className="text-lg font-semibold mb-4">빠른 시작</h3>
        <div className="flex gap-3">
          <Link href="/chat/upload" className="btn-primary">
            대화 업로드
          </Link>
          <Link href="/chat/review" className="btn-secondary">
            검수 큐 확인
          </Link>
          <Link href="/campaigns" className="btn-secondary">
            공동구매 관리
          </Link>
        </div>
      </div>

      {/* 최근 주문 */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">최근 주문</h3>
        {recentOrders.length === 0 ? (
          <p className="text-gray-500 text-sm">아직 주문이 없습니다.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-2 font-medium text-gray-600">주문번호</th>
                <th className="pb-2 font-medium text-gray-600">고객</th>
                <th className="pb-2 font-medium text-gray-600">캠페인</th>
                <th className="pb-2 font-medium text-gray-600">금액</th>
                <th className="pb-2 font-medium text-gray-600">상태</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => (
                <tr key={order.id} className="border-b border-gray-100">
                  <td className="py-2">
                    <Link
                      href={`/orders/${order.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td className="py-2">{order.customer.name}</td>
                  <td className="py-2">{order.campaign.title}</td>
                  <td className="py-2">
                    {order.totalAmount.toLocaleString()}원
                  </td>
                  <td className="py-2">
                    <StatusBadge status={order.status} />
                  </td>
                </tr>
              ))}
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
  href,
  color,
}: {
  title: string;
  value: number;
  href: string;
  color: string;
}) {
  const colorMap: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-green-50 text-green-700",
    purple: "bg-purple-50 text-purple-700",
    orange: "bg-orange-50 text-orange-700",
  };

  return (
    <Link href={href} className="card hover:shadow-md transition-shadow">
      <p className="text-sm text-gray-600 mb-1">{title}</p>
      <p className={`text-3xl font-bold ${colorMap[color]}`}>{value}</p>
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    PENDING: { label: "접수", className: "bg-yellow-100 text-yellow-800" },
    CONFIRMED: { label: "확인", className: "bg-blue-100 text-blue-800" },
    PAID: { label: "입금완료", className: "bg-green-100 text-green-800" },
    PREPARING: { label: "배송준비", className: "bg-purple-100 text-purple-800" },
    SHIPPING: { label: "배송중", className: "bg-indigo-100 text-indigo-800" },
    COMPLETED: { label: "완료", className: "bg-gray-100 text-gray-800" },
    CANCELLED: { label: "취소", className: "bg-red-100 text-red-800" },
  };

  const info = map[status] || { label: status, className: "bg-gray-100 text-gray-800" };

  return <span className={`badge ${info.className}`}>{info.label}</span>;
}
