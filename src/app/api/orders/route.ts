import { NextRequest, NextResponse } from "next/server";
import { createOrder, getOrders } from "@/lib/services/order.service";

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
    console.error("Order create error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "생성 실패" },
      { status: 500 }
    );
  }
}
