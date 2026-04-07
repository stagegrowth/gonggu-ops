import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CAMPAIGN_STATUSES,
  CampaignTransitionError,
  transitionCampaignStatus,
} from "@/lib/services/campaign.service";

const bodySchema = z.object({
  status: z.enum(CAMPAIGN_STATUSES),
  force: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  let parsed;
  try {
    const json = await req.json();
    parsed = bodySchema.safeParse(json);
  } catch {
    return NextResponse.json(
      { error: "INVALID_BODY", message: "JSON 파싱 실패" },
      { status: 400 }
    );
  }

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "INVALID_BODY",
        message: "요청 본문이 올바르지 않습니다.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const updated = await transitionCampaignStatus(
      id,
      parsed.data.status,
      { force: parsed.data.force }
    );
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof CampaignTransitionError) {
      const statusMap = {
        NOT_FOUND: 404,
        INVALID_TRANSITION: 400,
        UNPAID_REMAINING: 409,
      } as const;
      return NextResponse.json(
        {
          error: error.code,
          message: error.message,
          details: error.details,
        },
        { status: statusMap[error.code] }
      );
    }
    console.error("Campaign status transition error:", error);
    return NextResponse.json(
      { error: "INTERNAL", message: "상태 전이 실패" },
      { status: 500 }
    );
  }
}
