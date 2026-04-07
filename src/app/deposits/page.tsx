"use client";

import { useState, useEffect, useCallback } from "react";

interface Customer {
  id: string;
  name: string;
  depositBalance: number;
}

interface LedgerEntry {
  id: string;
  type: string;
  amount: number;
  balance: number;
  description: string;
  createdAt: string;
}

const TYPE_MAP: Record<string, { label: string; color: string }> = {
  DEPOSIT: { label: "충전", color: "text-green-600" },
  WITHDRAW: { label: "차감", color: "text-red-600" },
  REFUND: { label: "환불", color: "text-blue-600" },
  ADJUSTMENT: { label: "조정", color: "text-gray-600" },
};

export default function DepositsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"DEPOSIT" | "WITHDRAW">("DEPOSIT");
  const [description, setDescription] = useState("");

  const loadCustomers = useCallback(async () => {
    const res = await fetch("/api/customers");
    const data = await res.json();
    setCustomers(data);
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  async function loadLedger(customerId: string) {
    const res = await fetch(`/api/deposits?customerId=${customerId}`);
    const data = await res.json();
    setBalance(data.balance);
    setLedger(data.ledger);
  }

  useEffect(() => {
    if (selectedId) loadLedger(selectedId);
  }, [selectedId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !amount) return;

    await fetch("/api/deposits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: selectedId,
        type,
        amount: Number(amount),
        description: description || (type === "DEPOSIT" ? "예치금 충전" : "예치금 차감"),
      }),
    });

    setAmount("");
    setDescription("");
    loadLedger(selectedId);
    loadCustomers();
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">예치금 관리</h2>

      <div className="grid grid-cols-3 gap-6">
        {/* 고객 선택 */}
        <div className="card col-span-1">
          <h3 className="text-lg font-semibold mb-4">고객 선택</h3>
          <div className="space-y-2">
            {customers.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                  selectedId === c.id
                    ? "bg-blue-50 text-blue-700"
                    : "hover:bg-gray-100"
                }`}
              >
                <span className="font-medium">{c.name}</span>
                <span className="float-right text-gray-500">
                  {c.depositBalance.toLocaleString()}원
                </span>
              </button>
            ))}
            {customers.length === 0 && (
              <p className="text-sm text-gray-500">등록된 고객이 없습니다.</p>
            )}
          </div>
        </div>

        {/* 예치금 내역 */}
        <div className="col-span-2 space-y-6">
          {selectedId ? (
            <>
              {/* 잔액 + 충전/차감 */}
              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-sm text-gray-600">현재 잔액</p>
                    <p className="text-3xl font-bold text-blue-600">
                      {balance.toLocaleString()}원
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="flex gap-2 items-end">
                  <div>
                    <label className="label">구분</label>
                    <select
                      className="input"
                      value={type}
                      onChange={(e) =>
                        setType(e.target.value as "DEPOSIT" | "WITHDRAW")
                      }
                    >
                      <option value="DEPOSIT">충전</option>
                      <option value="WITHDRAW">차감</option>
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="label">금액</label>
                    <input
                      className="input"
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="금액"
                      required
                    />
                  </div>
                  <div className="flex-1">
                    <label className="label">설명 (선택)</label>
                    <input
                      className="input"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="설명"
                    />
                  </div>
                  <button type="submit" className="btn-primary">
                    실행
                  </button>
                </form>
              </div>

              {/* 거래 내역 */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4">거래 내역</h3>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-gray-200">
                      <th className="pb-2 font-medium text-gray-600">일시</th>
                      <th className="pb-2 font-medium text-gray-600">구분</th>
                      <th className="pb-2 font-medium text-gray-600">금액</th>
                      <th className="pb-2 font-medium text-gray-600">잔액</th>
                      <th className="pb-2 font-medium text-gray-600">설명</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((entry) => {
                      const info = TYPE_MAP[entry.type] || TYPE_MAP.ADJUSTMENT;
                      return (
                        <tr
                          key={entry.id}
                          className="border-b border-gray-100"
                        >
                          <td className="py-2 text-xs text-gray-500">
                            {new Date(entry.createdAt).toLocaleString("ko-KR")}
                          </td>
                          <td className="py-2">
                            <span className={info.color}>{info.label}</span>
                          </td>
                          <td className={`py-2 font-medium ${info.color}`}>
                            {entry.amount > 0 ? "+" : ""}
                            {entry.amount.toLocaleString()}원
                          </td>
                          <td className="py-2">
                            {entry.balance.toLocaleString()}원
                          </td>
                          <td className="py-2 text-gray-600">
                            {entry.description}
                          </td>
                        </tr>
                      );
                    })}
                    {ledger.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-gray-500"
                        >
                          거래 내역이 없습니다.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="card text-center py-12 text-gray-500">
              왼쪽에서 고객을 선택해주세요.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
