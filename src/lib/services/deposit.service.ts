import { prisma } from "@/lib/db";
import { assertCampaignMutable } from "@/lib/services/campaign.service";

async function assertOrderCampaignMutable(orderId?: string) {
  if (!orderId) return;
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { campaign: { select: { id: true, status: true } } },
  });
  if (order) assertCampaignMutable(order.campaign);
}

/**
 * 예치금 원장 서비스
 * 모든 예치금 변동은 이 서비스를 통해 처리
 */

export async function getBalance(customerId: string): Promise<number> {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { depositBalance: true },
  });
  return customer?.depositBalance ?? 0;
}

export async function addDeposit(params: {
  customerId: string;
  amount: number;
  description: string;
  orderId?: string;
}) {
  if (params.amount <= 0) throw new Error("충전 금액은 양수여야 합니다");
  await assertOrderCampaignMutable(params.orderId);

  const currentBalance = await getBalance(params.customerId);
  const newBalance = currentBalance + params.amount;

  const [ledger] = await prisma.$transaction([
    prisma.depositLedger.create({
      data: {
        customerId: params.customerId,
        type: "DEPOSIT",
        amount: params.amount,
        balance: newBalance,
        orderId: params.orderId,
        description: params.description,
      },
    }),
    prisma.customer.update({
      where: { id: params.customerId },
      data: { depositBalance: newBalance },
    }),
  ]);

  return ledger;
}

export async function withdrawDeposit(params: {
  customerId: string;
  amount: number;
  description: string;
  orderId?: string;
}) {
  if (params.amount <= 0) throw new Error("차감 금액은 양수여야 합니다");
  await assertOrderCampaignMutable(params.orderId);

  const currentBalance = await getBalance(params.customerId);
  if (currentBalance < params.amount) {
    throw new Error(
      `예치금 잔액 부족: 잔액 ${currentBalance}원, 요청 ${params.amount}원`
    );
  }

  const newBalance = currentBalance - params.amount;

  const [ledger] = await prisma.$transaction([
    prisma.depositLedger.create({
      data: {
        customerId: params.customerId,
        type: "WITHDRAW",
        amount: -params.amount,
        balance: newBalance,
        orderId: params.orderId,
        description: params.description,
      },
    }),
    prisma.customer.update({
      where: { id: params.customerId },
      data: { depositBalance: newBalance },
    }),
  ]);

  return ledger;
}

export async function refundDeposit(params: {
  customerId: string;
  amount: number;
  description: string;
  orderId?: string;
}) {
  if (params.amount <= 0) throw new Error("환불 금액은 양수여야 합니다");
  await assertOrderCampaignMutable(params.orderId);

  const currentBalance = await getBalance(params.customerId);
  const newBalance = currentBalance + params.amount;

  const [ledger] = await prisma.$transaction([
    prisma.depositLedger.create({
      data: {
        customerId: params.customerId,
        type: "REFUND",
        amount: params.amount,
        balance: newBalance,
        orderId: params.orderId,
        description: params.description,
      },
    }),
    prisma.customer.update({
      where: { id: params.customerId },
      data: { depositBalance: newBalance },
    }),
  ]);

  return ledger;
}

export async function getLedger(
  customerId: string,
  options?: { limit?: number }
) {
  return prisma.depositLedger.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    take: options?.limit || 50,
  });
}
