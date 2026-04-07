"use client";

import { useState, useEffect, useCallback } from "react";

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  source: string;
  createdAt: string;
  customer: { name: string };
  campaign: { title: string };
  items: Array<{
    product: { name: string };
    quantity: number;
    unitPrice: number;
    subtotal: number;
    option?: { name: string } | null;
  }>;
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  PENDING: { label: "접수", color: "bg-yellow-100 text-yellow-800" },
  CONFIRMED: { label: "확인", color: "bg-blue-100 text-blue-800" },
  PAID: { label: "입금완료", color: "bg-green-100 text-green-800" },
  PREPARING: { label: "배송준비", color: "bg-purple-100 text-purple-800" },
  SHIPPING: { label: "배송중", color: "bg-indigo-100 text-indigo-800" },
  COMPLETED: { label: "완료", color: "bg-gray-100 text-gray-800" },
  CANCELLED: { label: "취소", color: "bg-red-100 text-red-800" },
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/orders");
    setOrders(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-gray-500">로딩 중...</p>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">주문 관리</h2>

      {orders.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">
          주문이 없습니다.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-3 font-medium text-gray-600">주문번호</th>
                <th className="pb-3 font-medium text-gray-600">고객</th>
                <th className="pb-3 font-medium text-gray-600">캠페인</th>
                <th className="pb-3 font-medium text-gray-600">상품</th>
                <th className="pb-3 font-medium text-gray-600">금액</th>
                <th className="pb-3 font-medium text-gray-600">출처</th>
                <th className="pb-3 font-medium text-gray-600">상태</th>
                <th className="pb-3 font-medium text-gray-600">일시</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const st =
                  STATUS_MAP[order.status] || STATUS_MAP.PENDING;
                return (
                  <tr key={order.id} className="border-b border-gray-100">
                    <td className="py-3 font-mono text-xs">
                      {order.orderNumber}
                    </td>
                    <td className="py-3">{order.customer.name}</td>
                    <td className="py-3">{order.campaign.title}</td>
                    <td className="py-3 text-xs">
                      {order.items
                        .map(
                          (i) =>
                            `${i.product.name}${
                              i.option ? `(${i.option.name})` : ""
                            } x${i.quantity}`
                        )
                        .join(", ")}
                    </td>
                    <td className="py-3">
                      {order.totalAmount.toLocaleString()}원
                    </td>
                    <td className="py-3 text-xs text-gray-500">
                      {order.source === "CHAT_PARSE"
                        ? "대화"
                        : order.source === "WEB"
                        ? "웹"
                        : "수동"}
                    </td>
                    <td className="py-3">
                      <span className={`badge ${st.color}`}>{st.label}</span>
                    </td>
                    <td className="py-3 text-xs text-gray-500">
                      {new Date(order.createdAt).toLocaleDateString("ko-KR")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
