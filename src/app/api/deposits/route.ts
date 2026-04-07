import { NextRequest, NextResponse } from "next/server";
import {
  addDeposit,
  withdrawDeposit,
  getLedger,
  getBalance,
} from "@/lib/services/deposit.service";
import { CampaignLockedError } from "@/lib/services/campaign.service";

export async function GET(req: NextRequest) {
  const customerId = req.nextUrl.searchParams.get("customerId");
  if (!customerId) {
    return NextResponse.json(
      { error: "customerId는 필수입니다." },
      { status: 400 }
    );
  }

  try {
    const [balance, ledger] = await Promise.all([
      getBalance(customerId),
      getLedger(customerId),
    ]);
    return NextResponse.json({ balance, ledger });
  } catch (error) {
    console.error("Deposit query error:", error);
    return NextResponse.json({ error: "조회 실패" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { customerId, type, amount, description, orderId } = body;

    if (!customerId || !type || !amount) {
      return NextResponse.json(
        { error: "customerId, type, amount는 필수입니다." },
        { status: 400 }
      );
    }

    let result;
    if (type === "DEPOSIT") {
      result = await addDeposit({
        customerId,
        amount,
        description: description || "예치금 충전",
        orderId,
      });
    } else if (type === "WITHDRAW") {
      result = await withdrawDeposit({
        customerId,
        amount,
        description: description || "예치금 차감",
        orderId,
      });
    } else {
      return NextResponse.json(
        { error: "type은 DEPOSIT 또는 WITHDRAW여야 합니다." },
        { status: 400 }
      );
    }

    return NextResponse.json(result, { status: 201 });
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
    console.error("Deposit error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "처리 실패" },
      { status: 500 }
    );
  }
}
