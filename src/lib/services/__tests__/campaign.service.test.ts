import { describe, it, expect } from "vitest";
import {
  CAMPAIGN_STATUSES,
  CampaignStatus,
  CampaignLockedError,
  assertCampaignMutable,
  canTransition,
  computeUnpaid,
  isCampaignLocked,
  isOrderCreationBlocked,
} from "@/lib/services/campaign.service";

describe("canTransition", () => {
  // 허용된 전이 (유일한 true 케이스)
  const allowed: Array<[CampaignStatus, CampaignStatus]> = [
    ["DRAFT", "ACTIVE"],
    ["ACTIVE", "CLOSED"],
    ["CLOSED", "SETTLED"],
    ["CLOSED", "ACTIVE"],
  ];

  for (const [from, to] of allowed) {
    it(`허용: ${from} → ${to}`, () => {
      expect(canTransition(from, to)).toBe(true);
    });
  }

  // 전수 4×4 매트릭스: 위 allowed 에 없는 모든 조합은 false 여야 한다
  for (const from of CAMPAIGN_STATUSES) {
    for (const to of CAMPAIGN_STATUSES) {
      const isAllowed = allowed.some(([f, t]) => f === from && t === to);
      if (isAllowed) continue;
      it(`차단: ${from} → ${to}`, () => {
        expect(canTransition(from, to)).toBe(false);
      });
    }
  }
});

describe("isOrderCreationBlocked", () => {
  it("DRAFT/CLOSED/SETTLED 는 차단", () => {
    expect(isOrderCreationBlocked("DRAFT")).toBe(true);
    expect(isOrderCreationBlocked("CLOSED")).toBe(true);
    expect(isOrderCreationBlocked("SETTLED")).toBe(true);
  });
  it("ACTIVE 는 허용", () => {
    expect(isOrderCreationBlocked("ACTIVE")).toBe(false);
  });
});

describe("computeUnpaid", () => {
  it("주문 없음 → 0", () => {
    expect(computeUnpaid({ orders: [] })).toBe(0);
  });

  it("CANCELLED 주문은 무시", () => {
    expect(
      computeUnpaid({
        orders: [
          { status: "CANCELLED", totalAmount: 10000, payments: [] },
        ],
      })
    ).toBe(0);
  });

  it("CONFIRMED 결제로 완납된 경우 → 0", () => {
    expect(
      computeUnpaid({
        orders: [
          {
            status: "PAID",
            totalAmount: 10000,
            payments: [{ status: "CONFIRMED", amount: 10000 }],
          },
        ],
      })
    ).toBe(0);
  });

  it("부분 결제 → 차액만 미입금", () => {
    expect(
      computeUnpaid({
        orders: [
          {
            status: "CONFIRMED",
            totalAmount: 10000,
            payments: [{ status: "CONFIRMED", amount: 3000 }],
          },
        ],
      })
    ).toBe(7000);
  });

  it("PENDING 결제는 무시 (미입금 그대로)", () => {
    expect(
      computeUnpaid({
        orders: [
          {
            status: "PENDING",
            totalAmount: 5000,
            payments: [{ status: "PENDING", amount: 5000 }],
          },
        ],
      })
    ).toBe(5000);
  });

  it("초과 결제 → 해당 주문 0 클램프 (음수 아님)", () => {
    expect(
      computeUnpaid({
        orders: [
          {
            status: "PAID",
            totalAmount: 10000,
            payments: [{ status: "CONFIRMED", amount: 15000 }],
          },
        ],
      })
    ).toBe(0);
  });

  it("여러 주문 합산", () => {
    expect(
      computeUnpaid({
        orders: [
          {
            status: "PENDING",
            totalAmount: 10000,
            payments: [],
          },
          {
            status: "CONFIRMED",
            totalAmount: 20000,
            payments: [{ status: "CONFIRMED", amount: 5000 }],
          },
          {
            status: "CANCELLED",
            totalAmount: 99999,
            payments: [],
          },
        ],
      })
    ).toBe(10000 + 15000);
  });
});

describe("isCampaignLocked", () => {
  const cases: Array<[CampaignStatus, boolean]> = [
    ["DRAFT", false],
    ["ACTIVE", false],
    ["CLOSED", false],
    ["SETTLED", true],
  ];
  for (const [status, expected] of cases) {
    it(`${status} → ${expected}`, () => {
      expect(isCampaignLocked(status)).toBe(expected);
    });
  }
});

describe("assertCampaignMutable", () => {
  it("SETTLED 는 CampaignLockedError throw", () => {
    try {
      assertCampaignMutable({ id: "c1", status: "SETTLED" });
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(CampaignLockedError);
      const err = e as CampaignLockedError;
      expect(err.code).toBe("CAMPAIGN_LOCKED");
      expect(err.campaignId).toBe("c1");
      expect(err.status).toBe("SETTLED");
    }
  });
  it("DRAFT 는 통과", () => {
    expect(() =>
      assertCampaignMutable({ id: "c1", status: "DRAFT" })
    ).not.toThrow();
  });
  it("ACTIVE 는 통과", () => {
    expect(() =>
      assertCampaignMutable({ id: "c1", status: "ACTIVE" })
    ).not.toThrow();
  });
  it("CLOSED 는 통과", () => {
    expect(() =>
      assertCampaignMutable({ id: "c1", status: "CLOSED" })
    ).not.toThrow();
  });
});
