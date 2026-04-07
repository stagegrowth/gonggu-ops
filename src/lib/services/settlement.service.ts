import { prisma } from "@/lib/db";

const PAID_STATES = ["PAID", "PREPARING", "SHIPPING", "COMPLETED"];

export type CampaignSettlement = Awaited<ReturnType<typeof getCampaignSettlement>>;

/**
 * 캠페인 정산 리포트 데이터.
 * - 요약: 매출/입금/미수/취소
 * - 고객별 명세
 * - 상품별 집계
 * - 상태별 분포
 */
export async function getCampaignSettlement(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      products: true,
      orders: {
        include: {
          customer: { select: { id: true, name: true, phone: true } },
          items: { include: { product: true, option: true } },
          payments: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!campaign) return null;

  const orders = campaign.orders;
  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
  const cancelledOrders = orders.filter((o) => o.status === "CANCELLED");

  // 요약
  const grossRevenue = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
  const cancelledAmount = cancelledOrders.reduce(
    (s, o) => s + o.totalAmount,
    0
  );

  const confirmedPaymentsByOrder = new Map<string, number>();
  for (const o of orders) {
    const sum = o.payments
      .filter((p) => p.status === "CONFIRMED")
      .reduce((s, p) => s + p.amount, 0);
    confirmedPaymentsByOrder.set(o.id, sum);
  }

  const collectedRevenue = activeOrders.reduce(
    (s, o) => s + (confirmedPaymentsByOrder.get(o.id) || 0),
    0
  );
  const unpaidRevenue = grossRevenue - collectedRevenue;

  // 결제 방법별
  const methodTotals: Record<string, number> = {};
  for (const o of orders) {
    for (const p of o.payments) {
      if (p.status !== "CONFIRMED") continue;
      methodTotals[p.method] = (methodTotals[p.method] || 0) + p.amount;
    }
  }

  // 상태별
  const statusCounts: Record<string, number> = {};
  for (const o of orders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
  }

  // 고객별 명세
  type CustomerRow = {
    customerId: string;
    name: string;
    phone: string | null;
    orderCount: number;
    orderAmount: number;
    paidAmount: number;
    remaining: number;
    fullyPaid: boolean;
  };
  const customerMap = new Map<string, CustomerRow>();
  for (const o of activeOrders) {
    const cur =
      customerMap.get(o.customerId) || {
        customerId: o.customerId,
        name: o.customer.name,
        phone: o.customer.phone,
        orderCount: 0,
        orderAmount: 0,
        paidAmount: 0,
        remaining: 0,
        fullyPaid: false,
      };
    cur.orderCount += 1;
    cur.orderAmount += o.totalAmount;
    cur.paidAmount += confirmedPaymentsByOrder.get(o.id) || 0;
    customerMap.set(o.customerId, cur);
  }
  const customerRows = Array.from(customerMap.values())
    .map((r) => ({
      ...r,
      remaining: r.orderAmount - r.paidAmount,
      fullyPaid: r.paidAmount >= r.orderAmount,
    }))
    .sort((a, b) => b.orderAmount - a.orderAmount);

  // 상품별 집계
  type ProductRow = {
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    revenue: number;
  };
  const productMap = new Map<string, ProductRow>();
  for (const o of activeOrders) {
    for (const item of o.items) {
      const cur =
        productMap.get(item.productId) || {
          productId: item.productId,
          name: item.product.name,
          unit: item.product.unit,
          quantity: 0,
          revenue: 0,
        };
      cur.quantity += item.quantity;
      cur.revenue += item.subtotal;
      productMap.set(item.productId, cur);
    }
  }
  const productRows = Array.from(productMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  return {
    campaign,
    summary: {
      orderCount: orders.length,
      activeOrderCount: activeOrders.length,
      cancelledOrderCount: cancelledOrders.length,
      uniqueCustomers: customerRows.length,
      grossRevenue,
      collectedRevenue,
      unpaidRevenue,
      cancelledAmount,
      collectionRate:
        grossRevenue > 0 ? collectedRevenue / grossRevenue : 0,
      isFullySettled: unpaidRevenue === 0 && PAID_STATES,
    },
    methodTotals,
    statusCounts,
    customerRows,
    productRows,
  };
}
