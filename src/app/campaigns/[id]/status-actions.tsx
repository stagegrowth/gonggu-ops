"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  campaignId: string;
  status: string;
  unpaid: number;
};

export default function StatusActions({
  campaignId,
  status,
  unpaid,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function transition(next: string, force = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, force }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        if (res.status === 409 && body.error === "UNPAID_REMAINING") {
          if (
            confirm(
              `${body.message}\n그래도 정산 완료로 처리하시겠습니까?`
            )
          ) {
            return transition(next, true);
          }
          setError(body.message || "미입금 잔액이 있습니다.");
          return;
        }
        setError(body.message || `전이 실패 (${res.status})`);
        return;
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "전이 실패");
    } finally {
      setLoading(false);
    }
  }

  if (status === "SETTLED") {
    return (
      <div className="inline-flex items-center gap-2 text-sm text-gray-500">
        <span>🔒 정산 완료되어 잠김</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {status === "DRAFT" && (
        <button
          type="button"
          className="btn-primary text-sm"
          disabled={loading}
          onClick={() => transition("ACTIVE")}
        >
          캠페인 시작
        </button>
      )}
      {status === "ACTIVE" && (
        <button
          type="button"
          className="btn-primary text-sm"
          disabled={loading}
          onClick={() => {
            if (confirm("주문을 마감합니다. 이후 신규 주문이 차단됩니다.")) {
              transition("CLOSED");
            }
          }}
        >
          주문 마감
        </button>
      )}
      {status === "CLOSED" && (
        <>
          <button
            type="button"
            className="btn-primary text-sm"
            disabled={loading}
            onClick={() => {
              if (unpaid > 0) {
                if (
                  confirm(
                    `미입금 ${unpaid.toLocaleString()}원이 남아있습니다. 강제로 정산 완료 처리할까요?`
                  )
                ) {
                  transition("SETTLED", true);
                }
                return;
              }
              transition("SETTLED");
            }}
          >
            정산 완료 처리
          </button>
          <button
            type="button"
            className="btn-secondary text-sm"
            disabled={loading}
            onClick={() => transition("ACTIVE")}
          >
            다시 열기
          </button>
        </>
      )}
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  );
}
