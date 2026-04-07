"use client";

import { useState, useEffect, useCallback } from "react";

interface UnpaidOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  status: string;
  confirmedTotal: number;
  remaining: number;
  customer: { id: string; name: string; depositBalance: number };
  campaign: { id: string; title: string };
}

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: "계좌이체",
  DEPOSIT: "예치금",
  CASH: "현금",
  OTHER: "기타",
};

export default function PaymentsPage() {
  const [orders, setOrders] = useState<UnpaidOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [method, setMethod] = useState("BANK_TRANSFER");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/payments");
    const data = await res.json();
    if (Array.isArray(data)) setOrders(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openConfirm(order: UnpaidOrder) {
    setSelectedId(order.id);
    setMethod("BANK_TRANSFER");
    setAmount(String(order.remaining));
    setMemo("");
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: selectedId,
          method,
          amount: Number(amount),
          memo: memo || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "결제 확인 실패");
        return;
      }
      setSelectedId(null);
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="text-gray-500">로딩 중...</p>;

  const totalRemaining = orders.reduce((s, o) => s + o.remaining, 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">입금 확인</h2>
        <div className="text-sm text-gray-600">
          미입금 주문 <span className="font-semibold">{orders.length}건</span>{" "}
          / 미수금{" "}
          <span className="font-semibold text-orange-700">
            {totalRemaining.toLocaleString()}원
          </span>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">
          미입금 주문이 없습니다. 🎉
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200">
                <th className="pb-3 font-medium text-gray-600">주문번호</th>
                <th className="pb-3 font-medium text-gray-600">고객</th>
                <th className="pb-3 font-medium text-gray-600">캠페인</th>
                <th className="pb-3 font-medium text-gray-600 text-right">
                  주문액
                </th>
                <th className="pb-3 font-medium text-gray-600 text-right">
                  확인액
                </th>
                <th className="pb-3 font-medium text-gray-600 text-right">
                  잔액
                </th>
                <th className="pb-3 font-medium text-gray-600 text-right">
                  예치금
                </th>
                <th className="pb-3 font-medium text-gray-600"></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-gray-100">
                  <td className="py-3 font-mono text-xs">{o.orderNumber}</td>
                  <td className="py-3">{o.customer.name}</td>
                  <td className="py-3">{o.campaign.title}</td>
                  <td className="py-3 text-right">
                    {o.totalAmount.toLocaleString()}원
                  </td>
                  <td className="py-3 text-right text-gray-500">
                    {o.confirmedTotal.toLocaleString()}원
                  </td>
                  <td className="py-3 text-right font-semibold text-orange-700">
                    {o.remaining.toLocaleString()}원
                  </td>
                  <td className="py-3 text-right text-xs text-gray-500">
                    {o.customer.depositBalance.toLocaleString()}원
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => openConfirm(o)}
                      className="btn-primary text-xs px-3 py-1"
                    >
                      입금 확인
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 모달 */}
      {selectedId && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
          onClick={() => setSelectedId(null)}
        >
          <form
            onSubmit={submit}
            className="bg-white rounded-lg p-6 w-full max-w-md space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold">입금 확인</h3>
            {(() => {
              const o = orders.find((x) => x.id === selectedId);
              if (!o) return null;
              return (
                <div className="text-sm bg-gray-50 rounded p-3 space-y-1">
                  <div>
                    <span className="text-gray-600">주문: </span>
                    <span className="font-mono">{o.orderNumber}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">고객: </span>
                    {o.customer.name} (예치금{" "}
                    {o.customer.depositBalance.toLocaleString()}원)
                  </div>
                  <div>
                    <span className="text-gray-600">잔액: </span>
                    <span className="font-semibold text-orange-700">
                      {o.remaining.toLocaleString()}원
                    </span>
                  </div>
                </div>
              );
            })()}

            <div>
              <label className="label">결제 방법</label>
              <select
                className="input"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                {Object.entries(METHOD_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">금액</label>
              <input
                className="input"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                min="1"
              />
            </div>

            <div>
              <label className="label">메모 (선택)</label>
              <input
                className="input"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="예: 4/7 신한 1234"
              />
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 rounded p-2">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="btn-secondary"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary"
              >
                {submitting ? "처리 중..." : "확인"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
