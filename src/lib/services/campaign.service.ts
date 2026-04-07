import { prisma } from "@/lib/db";

export const CAMPAIGN_STATUSES = [
  "DRAFT",
  "ACTIVE",
  "CLOSED",
  "SETTLED",
] as const;

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

/**
 * 허용된 상태 전이 매트릭스.
 * - DRAFT   → ACTIVE
 * - ACTIVE  → CLOSED
 * - CLOSED  → SETTLED (미입금 없으면)
 * - CLOSED  → ACTIVE  (재개)
 * - SETTLED → (잠김, 어떤 전이도 불가)
 */
const ALLOWED: Record<CampaignStatus, ReadonlyArray<CampaignStatus>> = {
  DRAFT: ["ACTIVE"],
  ACTIVE: ["CLOSED"],
  CLOSED: ["SETTLED", "ACTIVE"],
  SETTLED: [],
};

export function isCampaignStatus(value: unknown): value is CampaignStatus {
  return (
    typeof value === "string" &&
    (CAMPAIGN_STATUSES as ReadonlyArray<string>).includes(value)
  );
}

export function canTransition(
  from: CampaignStatus,
  to: CampaignStatus
): boolean {
  if (from === to) return false;
  return ALLOWED[from].includes(to);
}

/** 주문 생성을 차단하는 상태 */
export function isOrderCreationBlocked(status: string): boolean {
  return status === "DRAFT" || status === "CLOSED" || status === "SETTLED";
}

/** 캠페인 전체 잠금 상태(수정·삭제 불가) */
export function isCampaignLocked(status: string): boolean {
  return status === "SETTLED";
}

export class CampaignLockedError extends Error {
  code = "CAMPAIGN_LOCKED" as const;
  constructor(
    public campaignId: string,
    public status: string
  ) {
    super("정산완료된 캠페인은 수정할 수 없습니다");
    this.name = "CampaignLockedError";
  }
}

export function assertCampaignMutable(campaign: {
  id: string;
  status: string;
}) {
  if (isCampaignLocked(campaign.status)) {
    throw new CampaignLockedError(campaign.id, campaign.status);
  }
}

type OrderLike = {
  status: string;
  totalAmount: number;
  payments: Array<{ status: string; amount: number }>;
};

type CampaignWithOrders = {
  orders: OrderLike[];
};

/**
 * 미입금 금액 계산.
 * - 취소된 주문은 제외
 * - 주문 총액 - 확인된(CONFIRMED) 결제 합계
 * - 음수는 0으로 클램프
 */
export function computeUnpaid(campaign: CampaignWithOrders): number {
  let unpaid = 0;
  for (const order of campaign.orders) {
    if (order.status === "CANCELLED") continue;
    const confirmed = order.payments
      .filter((p) => p.status === "CONFIRMED")
      .reduce((s, p) => s + p.amount, 0);
    const diff = order.totalAmount - confirmed;
    if (diff > 0) unpaid += diff;
  }
  return unpaid;
}

export class CampaignTransitionError extends Error {
  constructor(
    public code: "INVALID_TRANSITION" | "UNPAID_REMAINING" | "NOT_FOUND",
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "CampaignTransitionError";
  }
}

/**
 * 캠페인 상태 전이. 트랜잭션 내에서:
 * 1) 현재 캠페인 조회 (+ 주문/결제)
 * 2) canTransition 검증
 * 3) SETTLED 진입 시 미입금 검사 (force=true 이면 통과)
 * 4) status 업데이트
 */
export async function transitionCampaignStatus(
  id: string,
  next: CampaignStatus,
  options: { force?: boolean } = {}
) {
  return prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findUnique({
      where: { id },
      include: {
        orders: {
          include: { payments: true },
        },
      },
    });

    if (!campaign) {
      throw new CampaignTransitionError("NOT_FOUND", "Campaign not found");
    }

    const current = campaign.status as CampaignStatus;
    if (!isCampaignStatus(current)) {
      throw new CampaignTransitionError(
        "INVALID_TRANSITION",
        `Unknown current status: ${campaign.status}`
      );
    }

    if (!canTransition(current, next)) {
      throw new CampaignTransitionError(
        "INVALID_TRANSITION",
        `Cannot transition ${current} → ${next}`,
        { from: current, to: next }
      );
    }

    if (next === "SETTLED") {
      const unpaid = computeUnpaid(campaign);
      if (unpaid > 0 && !options.force) {
        throw new CampaignTransitionError(
          "UNPAID_REMAINING",
          `미입금 ${unpaid.toLocaleString()}원이 남아있습니다.`,
          { unpaid }
        );
      }
    }

    const updated = await tx.campaign.update({
      where: { id },
      data: { status: next },
    });

    return updated;
  });
}
