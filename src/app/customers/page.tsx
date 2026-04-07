"use client";

import { useState, useEffect, useCallback } from "react";

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  memo: string | null;
  depositBalance: number;
  aliases: Array<{ id: string; alias: string }>;
  _count: { orders: number };
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [alias, setAlias] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/customers");
    setCustomers(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone: phone || undefined,
        aliases: alias ? [alias] : undefined,
      }),
    });
    setName("");
    setPhone("");
    setAlias("");
    setShowForm(false);
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">고객 관리</h2>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? "취소" : "고객 등록"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card mb-6 space-y-4 max-w-lg">
          <div>
            <label className="label">이름</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">연락처 (선택)</label>
            <input
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label className="label">카톡 닉네임 (선택)</label>
            <input
              className="input"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="카카오톡에서 사용하는 닉네임"
            />
          </div>
          <button type="submit" className="btn-primary">
            등록
          </button>
        </form>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-gray-200">
              <th className="pb-3 font-medium text-gray-600">이름</th>
              <th className="pb-3 font-medium text-gray-600">카톡 닉네임</th>
              <th className="pb-3 font-medium text-gray-600">연락처</th>
              <th className="pb-3 font-medium text-gray-600">주문 수</th>
              <th className="pb-3 font-medium text-gray-600">예치금</th>
            </tr>
          </thead>
          <tbody>
            {customers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-500">
                  등록된 고객이 없습니다.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="border-b border-gray-100">
                  <td className="py-3 font-medium">{c.name}</td>
                  <td className="py-3 text-xs text-gray-500">
                    {c.aliases.map((a) => a.alias).join(", ") || "-"}
                  </td>
                  <td className="py-3">{c.phone || "-"}</td>
                  <td className="py-3">{c._count.orders}건</td>
                  <td className="py-3">
                    {c.depositBalance.toLocaleString()}원
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
