import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  confirmPayment,
  cancelPayment,
  getUnpaidOrders,
  type PaymentMethod,
} from "@/lib/services/payment.service";
import { CampaignLockedError } from "@/lib/services/campaign.service";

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

const ConfirmSchema = z.object({
  orderId: z.string().min(1),
  method: z.enum(["BANK_TRANSFER", "DEPOSIT", "CASH", "OTHER"]),
  amount: z.number().positive(),
  memo: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const campaignId = searchParams.get("campaignId") || undefined;
    const orders = await getUnpaidOrders({ campaignId });
    return NextResponse.json(orders);
  } catch (error) {
    console.error("Unpaid orders error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "조회 실패" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ConfirmSchema.parse(body);
    const result = await confirmPayment({
      orderId: parsed.orderId,
      method: parsed.method as PaymentMethod,
      amount: parsed.amount,
      memo: parsed.memo,
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof CampaignLockedError) return lockedResponse(error);
    console.error("Payment confirm error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "결제 확인 실패" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id)
      return NextResponse.json({ error: "id가 필요합니다" }, { status: 400 });
    const result = await cancelPayment(id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof CampaignLockedError) return lockedResponse(error);
    console.error("Payment cancel error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "취소 실패" },
      { status: 400 }
    );
  }
}
