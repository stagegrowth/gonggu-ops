"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface Campaign {
  id: string;
  title: string;
  description: string | null;
  status: string;
  startDate: string | null;
  endDate: string | null;
  products: Array<{
    id: string;
    name: string;
    price: number;
    unit: string;
  }>;
  _count: { orders: number };
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  DRAFT: { label: "준비", color: "bg-gray-100 text-gray-700" },
  ACTIVE: { label: "진행중", color: "bg-green-100 text-green-700" },
  CLOSED: { label: "마감", color: "bg-yellow-100 text-yellow-700" },
  SETTLED: { label: "정산완료", color: "bg-blue-100 text-blue-700" },
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [productName, setProductName] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productUnit, setProductUnit] = useState("박스");

  const load = useCallback(async () => {
    const res = await fetch("/api/campaigns");
    setCampaigns(await res.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        status: "ACTIVE",
        products: productName
          ? [{ name: productName, price: Number(productPrice), unit: productUnit }]
          : [],
      }),
    });
    setTitle("");
    setDescription("");
    setProductName("");
    setProductPrice("");
    setShowForm(false);
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">공동구매 관리</h2>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? "취소" : "새 공구 만들기"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card mb-6 space-y-4 max-w-lg">
          <div>
            <label className="label">공구 제목</label>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 3월 사과 공구"
              required
            />
          </div>
          <div>
            <label className="label">설명 (선택)</label>
            <textarea
              className="input h-20"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="border-t pt-4">
            <p className="text-sm font-medium text-gray-700 mb-2">
              상품 (1개만 우선 등록, 추가는 추후 기능)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <input
                className="input"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="상품명"
              />
              <input
                className="input"
                type="number"
                value={productPrice}
                onChange={(e) => setProductPrice(e.target.value)}
                placeholder="가격"
              />
              <select
                className="input"
                value={productUnit}
                onChange={(e) => setProductUnit(e.target.value)}
              >
                <option value="개">개</option>
                <option value="박스">박스</option>
                <option value="kg">kg</option>
                <option value="팩">팩</option>
                <option value="세트">세트</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn-primary">
            생성
          </button>
        </form>
      )}

      <div className="grid gap-4">
        {campaigns.length === 0 ? (
          <div className="card text-center py-12 text-gray-500">
            등록된 공동구매가 없습니다.
          </div>
        ) : (
          campaigns.map((c) => {
            const st = STATUS_MAP[c.status] || STATUS_MAP.DRAFT;
            return (
              <div key={c.id} className="card">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Link
                        href={`/campaigns/${c.id}`}
                        className="text-lg font-semibold text-blue-700 hover:underline"
                      >
                        {c.title}
                      </Link>
                      <span className={`badge ${st.color}`}>{st.label}</span>
                    </div>
                    {c.description && (
                      <p className="text-sm text-gray-600 mb-2">
                        {c.description}
                      </p>
                    )}
                    <div className="flex gap-4 text-sm text-gray-500">
                      <span>주문 {c._count.orders}건</span>
                      <span>
                        상품:{" "}
                        {c.products.map((p) => `${p.name} (${p.price.toLocaleString()}원/${p.unit})`).join(", ") || "없음"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
