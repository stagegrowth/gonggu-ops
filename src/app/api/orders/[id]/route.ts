import { NextRequest, NextResponse } from "next/server";
import { getOrderById, updateOrderStatus } from "@/lib/services/order.service";
import {
  assertCampaignMutable,
  CampaignLockedError,
} from "@/lib/services/campaign.service";
import { prisma } from "@/lib/db";

function lockedResponse(error: CampaignLockedError) {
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

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const order = await getOrderById(id);
    if (!order) {
      return NextResponse.json({ error: "주문을 찾을 수 없습니다." }, { status: 404 });
    }
    return NextResponse.json(order);
  } catch (error) {
    console.error("Order detail error:", error);
    return NextResponse.json({ error: "조회 실패" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    // 캠페인 잠금 가드
    const existing = await prisma.order.findUnique({
      where: { id },
      include: { campaign: { select: { id: true, status: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "주문을 찾을 수 없습니다." },
        { status: 404 }
      );
    }
    assertCampaignMutable(existing.campaign);

    // 상태 변경
    if (body.status) {
      await updateOrderStatus({
        orderId: id,
        status: body.status,
        reason: body.reason,
      });
    }

    // 기타 필드 업데이트
    const updateData: Record<string, unknown> = {};
    if (body.shippingAddress !== undefined)
      updateData.shippingAddress = body.shippingAddress;
    if (body.memo !== undefined) updateData.memo = body.memo;

    if (Object.keys(updateData).length > 0) {
      await prisma.order.update({ where: { id }, data: updateData });
    }

    const order = await getOrderById(id);
    return NextResponse.json(order);
  } catch (error) {
    if (error instanceof CampaignLockedError) return lockedResponse(error);
    console.error("Order update error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "수정 실패" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await updateOrderStatus({
      orderId: id,
      status: "CANCELLED",
      reason: "운영자 삭제",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof CampaignLockedError) return lockedResponse(error);
    console.error("Order delete error:", error);
    return NextResponse.json({ error: "삭제 실패" }, { status: 500 });
  }
}
