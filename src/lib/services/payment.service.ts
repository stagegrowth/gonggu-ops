import { prisma } from "@/lib/db";
import { assertCampaignMutable } from "@/lib/services/campaign.service";

export type PaymentMethod = "BANK_TRANSFER" | "DEPOSIT" | "CASH" | "OTHER";

const PAID_STATES = ["PAID", "PREPARING", "SHIPPING", "COMPLETED"];

/**
 * 결제 확인.
 * - Payment 레코드를 CONFIRMED 상태로 생성
 * - method=DEPOSIT 인 경우 예치금 원장에서 차감 + customer.depositBalance 갱신
 * - 누적 확인 결제액 >= 주문 총액 이면 Order 상태를 PAID 로 자동 전이 (단, 이미 PAID 이상이면 유지)
 *
 * 트랜잭션 보장: 한 트랜잭션 내에서 Payment 생성 / Ledger 차감 / Customer 잔액 / Order 상태 전이를 묶음.
 */
export async function confirmPayment(params: {
  orderId: string;
  method: PaymentMethod;
  amount: number;
  memo?: string;
}) {
  if (params.amount <= 0) throw new Error("결제 금액은 양수여야 합니다");

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: {
        payments: true,
        campaign: { select: { id: true, status: true } },
      },
    });
    if (!order) throw new Error("주문을 찾을 수 없습니다");
    assertCampaignMutable(order.campaign);
    if (order.status === "CANCELLED")
      throw new Error("취소된 주문에는 결제를 확인할 수 없습니다");

    // 1) 예치금 차감 (DEPOSIT 메서드만)
    if (params.method === "DEPOSIT") {
      const customer = await tx.customer.findUnique({
        where: { id: order.customerId },
        select: { depositBalance: true },
      });
      if (!customer) throw new Error("고객을 찾을 수 없습니다");
      if (customer.depositBalance < params.amount) {
        throw new Error(
          `예치금 잔액 부족: 잔액 ${customer.depositBalance}원, 요청 ${params.amount}원`
        );
      }
      const newBalance = customer.depositBalance - params.amount;
      await tx.depositLedger.create({
        data: {
          customerId: order.customerId,
          type: "WITHDRAW",
          amount: -params.amount,
          balance: newBalance,
          orderId: order.id,
          description: `주문 ${order.orderNumber} 결제(예치금)`,
        },
      });
      await tx.customer.update({
        where: { id: order.customerId },
        data: { depositBalance: newBalance },
      });
    }

    // 2) Payment 생성
    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        method: params.method,
        amount: params.amount,
        status: "CONFIRMED",
        confirmedAt: new Date(),
        memo: params.memo,
      },
    });

    // 3) 자동 상태 전이: 누적 confirmed 금액이 totalAmount 이상이면 PAID
    const confirmedTotal =
      order.payments
        .filter((p) => p.status === "CONFIRMED")
        .reduce((s, p) => s + p.amount, 0) + params.amount;

    let newStatus = order.status;
    if (
      confirmedTotal >= order.totalAmount &&
      !PAID_STATES.includes(order.status)
    ) {
      newStatus = "PAID";
      await tx.order.update({
        where: { id: order.id },
        data: { status: newStatus },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: newStatus,
          reason: `결제 확인 (누적 ${confirmedTotal.toLocaleString()}원)`,
        },
      });
    }

    return { payment, newStatus, confirmedTotal };
  });
}

export async function cancelPayment(paymentId: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: { include: { campaign: { select: { id: true, status: true } } } },
      },
    });
    if (!payment) throw new Error("결제를 찾을 수 없습니다");
    assertCampaignMutable(payment.order.campaign);
    if (payment.status === "CANCELLED")
      throw new Error("이미 취소된 결제입니다");

    // DEPOSIT 환원
    if (payment.method === "DEPOSIT" && payment.status === "CONFIRMED") {
      const customer = await tx.customer.findUnique({
        where: { id: payment.order.customerId },
        select: { depositBalance: true },
      });
      if (customer) {
        const newBalance = customer.depositBalance + payment.amount;
        await tx.depositLedger.create({
          data: {
            customerId: payment.order.customerId,
            type: "REFUND",
            amount: payment.amount,
            balance: newBalance,
            orderId: payment.orderId,
            description: `주문 ${payment.order.orderNumber} 결제 취소(예치금 환원)`,
          },
        });
        await tx.customer.update({
          where: { id: payment.order.customerId },
          data: { depositBalance: newBalance },
        });
      }
    }

    return tx.payment.update({
      where: { id: paymentId },
      data: { status: "CANCELLED" },
    });
  });
}

export async function getUnpaidOrders(filters?: { campaignId?: string }) {
  // PENDING/CONFIRMED 상태 + 취소되지 않은 주문, 누적 confirmed 결제액이 totalAmount 미만
  const orders = await prisma.order.findMany({
    where: {
      campaignId: filters?.campaignId,
      status: { in: ["PENDING", "CONFIRMED"] },
    },
    include: {
      customer: { select: { id: true, name: true, depositBalance: true } },
      campaign: { select: { id: true, title: true } },
      payments: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return orders.map((o) => {
    const confirmedTotal = o.payments
      .filter((p) => p.status === "CONFIRMED")
      .reduce((s, p) => s + p.amount, 0);
    return {
      ...o,
      confirmedTotal,
      remaining: o.totalAmount - confirmedTotal,
    };
  });
}
