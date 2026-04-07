import { NextRequest, NextResponse } from "next/server";
import {
  createOrder,
  getOrders,
  OrderCreationBlockedError,
} from "@/lib/services/order.service";
import { CampaignLockedError } from "@/lib/services/campaign.service";

export async function GET(req: NextRequest) {
  const campaignId =
    req.nextUrl.searchParams.get("campaignId") || undefined;
  const customerId =
    req.nextUrl.searchParams.get("customerId") || undefined;
  const status = req.nextUrl.searchParams.get("status") || undefined;

  try {
    const orders = await getOrders({ campaignId, customerId, status });
    return NextResponse.json(orders);
  } catch (error) {
    console.error("Order list error:", error);
    return NextResponse.json({ error: "조회 실패" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const order = await createOrder(body);
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    if (error instanceof CampaignLockedError) {
      return NextResponse.json(
        {
          error: error.code,
          message: error.message,
          campaignId: error.campaignId,
          status: error.status,
        },
        { status: 409 }
      );
    }
    if (error instanceof OrderCreationBlockedError) {
      return NextResponse.json(
        {
          error: error.code,
          message: error.message,
          campaignStatus: error.campaignStatus,
        },
        { status: 400 }
      );
    }
    console.error("Order create error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "생성 실패" },
      { status: 500 }
    );
  }
}
