import { NextRequest, NextResponse } from "next/server";
import { uploadAndParseChat } from "@/lib/services/chat.service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { filename, rawContent, uploadType, campaignId } = body;

    if (!rawContent || !rawContent.trim()) {
      return NextResponse.json(
        { error: "대화 내용이 비어있습니다." },
        { status: 400 }
      );
    }

    const result = await uploadAndParseChat({
      filename: filename || "upload.txt",
      rawContent,
      uploadType: uploadType || "ORDER_PARSE",
      campaignId,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Chat upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "업로드 실패" },
      { status: 500 }
    );
  }
}
