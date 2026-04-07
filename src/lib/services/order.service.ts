import { prisma } from "@/lib/db";
import {
  assertCampaignMutable,
  isOrderCreationBlocked,
} from "@/lib/services/campaign.service";

export class OrderCreationBlockedError extends Error {
  code = "CAMPAIGN_NOT_ACCEPTING_ORDERS" as const;
  constructor(public campaignStatus: string) {
    super(
      `현재 캠페인 상태(${campaignStatus})에서는 신규 주문을 생성할 수 없습니다.`
    );
    this.name = "OrderCreationBlockedError";
  }
}

function generateOrderNumber(): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ORD-${dateStr}-${rand}`;
}

export async function createOrder(params: {
  customerId: string;
  campaignId: string;
  items: Array<{
    productId: string;
    optionId?: string;
    quantity: number;
  }>;
  source?: "CHAT_PARSE" | "MANUAL" | "WEB";
  sourceMessageId?: string;
  shippingAddress?: string;
  memo?: string;
}) {
  // 캠페인 상태 가드: DRAFT/CLOSED/SETTLED 차단
  const campaign = await prisma.campaign.findUnique({
    where: { id: params.campaignId },
    select: { status: true },
  });
  if (!campaign) throw new Error(`Campaign not found: ${params.campaignId}`);
  if (isOrderCreationBlocked(campaign.status)) {
    throw new OrderCreationBlockedError(campaign.status);
  }

  // 상품 가격 조회
  const productIds = params.items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: { options: true },
  });

  const productMap = new Map(products.map((p) => [p.id, p]));

  // 주문 항목 계산
  const orderItems = params.items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) throw new Error(`Product not found: ${item.productId}`);

    let unitPrice = product.price;
    if (item.optionId) {
      const option = product.options.find((o) => o.id === item.optionId);
      if (option) unitPrice += option.priceAdjustment;
    }

    return {
      productId: item.productId,
      optionId: item.optionId,
      quantity: item.quantity,
      unitPrice,
      subtotal: unitPrice * item.quantity,
    };
  });

  const totalAmount = orderItems.reduce((sum, item) => sum + item.subtotal, 0);

  return prisma.order.create({
    data: {
      orderNumber: generateOrderNumber(),
      customerId: params.customerId,
      campaignId: params.campaignId,
      status: "PENDING",
      totalAmount,
      source: params.source || "MANUAL",
      sourceMessageId: params.sourceMessageId,
      shippingAddress: params.shippingAddress,
      memo: params.memo,
      items: {
        create: orderItems,
      },
      statusHistory: {
        create: {
          toStatus: "PENDING",
          reason: "주문 생성",
        },
      },
    },
    include: {
      items: { include: { product: true, option: true } },
      customer: true,
      campaign: true,
    },
  });
}

export async function updateOrderStatus(params: {
  orderId: string;
  status: string;
  reason?: string;
}) {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: { campaign: { select: { id: true, status: true } } },
  });
  if (!order) throw new Error("Order not found");
  assertCampaignMutable(order.campaign);

  return prisma.$transaction([
    prisma.order.update({
      where: { id: params.orderId },
      data: { status: params.status },
    }),
    prisma.orderStatusHistory.create({
      data: {
        orderId: params.orderId,
        fromStatus: order.status,
        toStatus: params.status,
        reason: params.reason,
      },
    }),
  ]);
}

export async function getOrders(filters?: {
  campaignId?: string;
  customerId?: string;
  status?: string;
}) {
  return prisma.order.findMany({
    where: {
      campaignId: filters?.campaignId,
      customerId: filters?.customerId,
      status: filters?.status,
    },
    include: {
      items: { include: { product: true, option: true } },
      customer: true,
      campaign: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getOrderById(id: string) {
  return prisma.order.findUnique({
    where: { id },
    include: {
      items: { include: { product: true, option: true } },
      customer: true,
      campaign: true,
      statusHistory: { orderBy: { createdAt: "desc" } },
      payments: true,
    },
  });
}
