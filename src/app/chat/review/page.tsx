"use client";

import { useState, useEffect, useCallback, useMemo } from "react";

interface ReviewItem {
  id: string;
  status: string;
  resultOrderId?: string;
  parsedIntent: {
    id: string;
    intentType: string;
    confidence: number;
    extractedData: string;
    message: {
      id: string;
      sender: string;
      content: string;
      timestamp: string;
      upload: {
        id: string;
        filename: string;
        campaignId?: string;
      };
    };
  };
}

interface Customer {
  id: string;
  name: string;
  aliases: { alias: string }[];
}

interface Campaign {
  id: string;
  title: string;
  products: { id: string; name: string; price: number; unit: string }[];
}

const INTENT_LABELS: Record<string, { label: string; color: string }> = {
  ORDER: { label: "주문", color: "bg-blue-100 text-blue-800" },
  CHANGE: { label: "변경", color: "bg-yellow-100 text-yellow-800" },
  CANCEL: { label: "취소", color: "bg-red-100 text-red-800" },
  PAYMENT: { label: "입금", color: "bg-green-100 text-green-800" },
  INQUIRY: { label: "문의", color: "bg-purple-100 text-purple-800" },
  CHAT: { label: "대화", color: "bg-gray-100 text-gray-600" },
  UNKNOWN: { label: "불확실", color: "bg-orange-100 text-orange-800" },
};

function confidenceColor(c: number): string {
  if (c >= 0.8) return "text-green-600";
  if (c >= 0.5) return "text-yellow-600";
  return "text-red-600";
}

// ── 주문 승인 폼 ──
function OrderApprovalForm({
  item,
  onSubmit,
  onCancel,
}: {
  item: ReviewItem;
  onSubmit: (data: {
    customerId?: string;
    campaignId: string;
    productId: string;
    quantity: number;
  }) => void;
  onCancel: () => void;
}) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [loadingRef, setLoadingRef] = useState(true);

  const extracted = useMemo(() => {
    try {
      return JSON.parse(item.parsedIntent.extractedData) as Record<
        string,
        string | number
      >;
    } catch {
      return {} as Record<string, string | number>;
    }
  }, [item.parsedIntent.extractedData]);

  useEffect(() => {
    Promise.all([
      fetch("/api/customers").then((r) => r.json()),
      fetch("/api/campaigns").then((r) => r.json()),
    ]).then(([c, cam]) => {
      setCustomers(c);
      setCampaigns(cam);

      // 프리필: 캠페인
      const uploadCampaignId = item.parsedIntent.message.upload.campaignId;
      if (uploadCampaignId) {
        setCampaignId(uploadCampaignId);
        // 상품 자동매칭
        const campaign = (cam as Campaign[]).find(
          (x) => x.id === uploadCampaignId
        );
        if (campaign && extracted.productName) {
          const match = campaign.products.find(
            (p) =>
              p.name === extracted.productName ||
              p.name.includes(String(extracted.productName))
          );
          if (match) setProductId(match.id);
        }
      }

      // 프리필: 고객 (sender → alias 매칭)
      const sender = item.parsedIntent.message.sender;
      const matched = (c as Customer[]).find(
        (cust) =>
          cust.name === sender ||
          cust.aliases.some((a) => a.alias === sender)
      );
      if (matched) setCustomerId(matched.id);

      // 프리필: 수량
      if (extracted.quantity) setQuantity(Number(extracted.quantity));

      setLoadingRef(false);
    });
  }, [item, extracted]);

  const selectedCampaign = campaigns.find((c) => c.id === campaignId);

  if (loadingRef)
    return <p className="text-sm text-gray-400 mt-2">데이터 로딩 중...</p>;

  return (
    <div className="mt-3 border-t pt-3 space-y-3">
      {/* 고객 */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          고객 (발신자: {item.parsedIntent.message.sender})
        </label>
        <select
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          className="input text-sm w-full"
        >
          <option value="">-- 고객 미지정 (수동 연결 필요) --</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.aliases.length > 0 &&
                ` (${c.aliases.map((a) => a.alias).join(", ")})`}
            </option>
          ))}
        </select>
      </div>

      {/* 캠페인 */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          캠페인
        </label>
        <select
          value={campaignId}
          onChange={(e) => {
            setCampaignId(e.target.value);
            setProductId("");
          }}
          className="input text-sm w-full"
        >
          <option value="">-- 캠페인 선택 --</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      {/* 상품 */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          상품{" "}
          {extracted.productName && (
            <span className="text-gray-400">
              (추출: {String(extracted.productName)})
            </span>
          )}
        </label>
        <select
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          className="input text-sm w-full"
          disabled={!selectedCampaign}
        >
          <option value="">-- 상품 선택 --</option>
          {selectedCampaign?.products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.price.toLocaleString()}원/{p.unit})
            </option>
          ))}
        </select>
      </div>

      {/* 수량 */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          수량
        </label>
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="input text-sm w-24"
        />
      </div>

      {/* 버튼 */}
      <div className="flex gap-2 pt-1">
        <button
          onClick={() => {
            if (!campaignId || !productId) {
              alert("캠페인과 상품을 선택해주세요.");
              return;
            }
            onSubmit({
              customerId: customerId || undefined,
              campaignId,
              productId,
              quantity,
            });
          }}
          className="btn-success text-xs"
        >
          주문 생성 및 승인
        </button>
        <button onClick={onCancel} className="btn-secondary text-xs">
          취소
        </button>
      </div>
    </div>
  );
}

// ── 메인 페이지 ──
export default function ReviewQueuePage() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("PENDING");
  const [approvalFormId, setApprovalFormId] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState<Record<string, string>>(
    {}
  );

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/review?status=${filter}`);
      const data = await res.json();
      setItems(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  async function handleReview(
    taskId: string,
    action: "APPROVED" | "MODIFIED" | "REJECTED",
    extra?: {
      rejectionReason?: string;
      customerId?: string;
      campaignId?: string;
      productId?: string;
      quantity?: number;
    }
  ) {
    const res = await fetch("/api/review", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewTaskId: taskId,
        action,
        rejectionReason: extra?.rejectionReason,
        customerId: extra?.customerId,
        campaignId: extra?.campaignId,
        productId: extra?.productId,
        quantity: extra?.quantity,
      }),
    });

    const result = await res.json();

    if (result.orderCreated && result.resultOrderId) {
      setResultMessage((prev) => ({
        ...prev,
        [taskId]: `주문 생성 완료 (ID: ${result.resultOrderId})`,
      }));
    } else if (
      result.customerMatched === false &&
      (action === "APPROVED" || action === "MODIFIED")
    ) {
      setResultMessage((prev) => ({
        ...prev,
        [taskId]:
          "승인 완료 - 고객 미매칭. 수동으로 고객을 연결해주세요.",
      }));
    }

    setApprovalFormId(null);
    loadItems();
  }

  function handleApproveClick(item: ReviewItem) {
    if (item.parsedIntent.intentType === "ORDER") {
      setApprovalFormId(item.id);
    } else {
      handleReview(item.id, "APPROVED");
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">검수 큐</h2>
        <div className="flex gap-2">
          {["PENDING", "APPROVED", "REJECTED"].map((s) => (
            <button
              key={s}
              onClick={() => {
                setFilter(s);
                setApprovalFormId(null);
              }}
              className={`btn text-xs ${
                filter === s ? "btn-primary" : "btn-secondary"
              }`}
            >
              {s === "PENDING"
                ? "대기"
                : s === "APPROVED"
                ? "승인됨"
                : "거부됨"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-gray-500">로딩 중...</p>
      ) : items.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-500">검수 대기 항목이 없습니다.</p>
          <a
            href="/chat/upload"
            className="inline-block mt-2 text-blue-600 hover:underline text-sm"
          >
            대화 업로드하기
          </a>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const intent = item.parsedIntent;
            const info =
              INTENT_LABELS[intent.intentType] || INTENT_LABELS.UNKNOWN;
            let extracted: Record<string, string | number | boolean> = {};
            try {
              extracted = JSON.parse(intent.extractedData);
            } catch {
              // ignore
            }

            return (
              <div key={item.id} className="card">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {/* 메타 정보 */}
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`badge ${info.color}`}>
                        {info.label}
                      </span>
                      <span
                        className={`text-sm font-mono ${confidenceColor(
                          intent.confidence
                        )}`}
                      >
                        {(intent.confidence * 100).toFixed(0)}%
                      </span>
                      <span className="text-xs text-gray-400">
                        {intent.message.upload.filename}
                      </span>
                    </div>

                    {/* 메시지 */}
                    <div className="bg-gray-50 rounded-lg p-3 mb-3">
                      <p className="text-xs text-gray-500 mb-1">
                        [{intent.message.sender}]{" "}
                        {new Date(intent.message.timestamp).toLocaleString(
                          "ko-KR"
                        )}
                      </p>
                      <p className="text-sm font-medium">
                        {intent.message.content}
                      </p>
                    </div>

                    {/* 추출 데이터 */}
                    {Object.keys(extracted).length > 1 && (
                      <div className="text-xs text-gray-600 space-x-3">
                        {extracted.productName && (
                          <span>
                            상품:{" "}
                            <strong>{String(extracted.productName)}</strong>
                          </span>
                        )}
                        {extracted.quantity && (
                          <span>
                            수량: <strong>{String(extracted.quantity)}</strong>
                            {String(extracted.unit || "")}
                          </span>
                        )}
                        {extracted.amount && (
                          <span>
                            금액:{" "}
                            <strong>
                              {Number(extracted.amount).toLocaleString()}
                            </strong>
                            원
                          </span>
                        )}
                      </div>
                    )}

                    {/* 승인 결과 메시지 */}
                    {resultMessage[item.id] && (
                      <div className="mt-2 text-xs text-green-700 bg-green-50 rounded p-2">
                        {resultMessage[item.id]}
                      </div>
                    )}

                    {/* 승인된 주문 표시 */}
                    {item.resultOrderId && filter !== "PENDING" && (
                      <div className="mt-2 text-xs text-blue-700 bg-blue-50 rounded p-2">
                        생성된 주문: {item.resultOrderId}
                      </div>
                    )}

                    {/* ORDER 승인 폼 */}
                    {approvalFormId === item.id && (
                      <OrderApprovalForm
                        item={item}
                        onSubmit={(data) =>
                          handleReview(item.id, "APPROVED", data)
                        }
                        onCancel={() => setApprovalFormId(null)}
                      />
                    )}
                  </div>

                  {/* 액션 버튼 */}
                  {filter === "PENDING" && approvalFormId !== item.id && (
                    <div className="flex gap-2 ml-4">
                      <button
                        onClick={() => handleApproveClick(item)}
                        className="btn-success text-xs"
                      >
                        승인
                      </button>
                      <button
                        onClick={() =>
                          handleReview(item.id, "REJECTED", {
                            rejectionReason: "not_order",
                          })
                        }
                        className="btn-danger text-xs"
                      >
                        거부
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
