import { NextRequest, NextResponse } from "next/server";
import { getReviewQueue, reviewIntent } from "@/lib/services/chat.service";
import { OrderCreationBlockedError } from "@/lib/services/order.service";
import { CampaignLockedError } from "@/lib/services/campaign.service";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status") || "PENDING";
  const uploadId = req.nextUrl.searchParams.get("uploadId") || undefined;
  const intentType = req.nextUrl.searchParams.get("intentType") || undefined;

  try {
    const items = await getReviewQueue({ status, uploadId, intentType });
    return NextResponse.json(items);
  } catch (error) {
    console.error("Review queue error:", error);
    return NextResponse.json({ error: "조회 실패" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      reviewTaskId,
      action,
      reviewedData,
      rejectionReason,
      customerId,
      campaignId,
      productId,
      quantity,
    } = body;

    if (!reviewTaskId || !action) {
      return NextResponse.json(
        { error: "reviewTaskId와 action은 필수입니다." },
        { status: 400 }
      );
    }

    const orderData =
      campaignId && productId && quantity
        ? { customerId, campaignId, productId, quantity: Number(quantity) }
        : undefined;

    const result = await reviewIntent({
      reviewTaskId,
      action,
      reviewedData,
      rejectionReason,
      orderData,
    });

    return NextResponse.json(result);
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
    console.error("Review error:", error);
    return NextResponse.json({ error: "검수 실패" }, { status: 500 });
  }
}
