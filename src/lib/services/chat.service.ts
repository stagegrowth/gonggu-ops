import { prisma } from "@/lib/db";
import { createParser } from "@/lib/parser";
import crypto from "crypto";

/**
 * 대화 업로드 및 파싱 서비스
 */

function hashContent(
  timestamp: Date,
  sender: string,
  content: string
): string {
  return crypto
    .createHash("sha256")
    .update(`${timestamp.toISOString()}|${sender}|${content}`)
    .digest("hex");
}

export async function uploadAndParseChat(params: {
  filename: string;
  rawContent: string;
  uploadType: "ORDER_PARSE" | "ANALYSIS";
  campaignId?: string;
}) {
  const parser = createParser();

  // 1. 메시지 분리
  const parsedMessages = parser.parseMessages(params.rawContent);

  // 2. ChatUpload 생성
  const upload = await prisma.chatUpload.create({
    data: {
      filename: params.filename,
      rawContent: params.rawContent,
      uploadType: params.uploadType,
      messageCount: parsedMessages.length,
      status: "PARSING",
      campaignId: params.campaignId,
    },
  });

  // 3. 활성 상품 목록 조회 (캠페인 연결 시)
  let activeProducts: string[] = [];
  if (params.campaignId) {
    const products = await prisma.product.findMany({
      where: { campaignId: params.campaignId, isActive: true },
      select: { name: true },
    });
    activeProducts = products.map((p) => p.name);
  }

  // 4. 각 메시지 저장 + 의도 파싱
  let savedCount = 0;
  for (let i = 0; i < parsedMessages.length; i++) {
    const msg = parsedMessages[i];
    if (msg.isSystemMessage) continue;

    const contentHash = hashContent(msg.timestamp, msg.sender, msg.content);

    // 중복 체크
    const existing = await prisma.chatMessage.findUnique({
      where: { contentHash },
    });
    if (existing) continue;

    // 컨텍스트 (전후 3개 메시지)
    const contextStart = Math.max(0, i - 3);
    const contextEnd = Math.min(parsedMessages.length, i + 3);
    const context = parsedMessages.slice(contextStart, contextEnd);

    // 의도 추출
    const intent = parser.extractIntent(msg, context, activeProducts);

    // 메시지 + 파싱 결과 저장
    const savedMessage = await prisma.chatMessage.create({
      data: {
        uploadId: upload.id,
        timestamp: msg.timestamp,
        sender: msg.sender,
        content: msg.content,
        messageIndex: i,
        contentHash,
        parsedIntent: {
          create: {
            intentType: intent.intentType,
            confidence: intent.confidence,
            extractedData: JSON.stringify(intent.extractedData),
            parserVersion: "rule-v1",
            reviewTask: {
              create: {
                status: "PENDING",
              },
            },
          },
        },
      },
    });

    savedCount++;
  }

  // 5. 업로드 상태 업데이트
  await prisma.chatUpload.update({
    where: { id: upload.id },
    data: {
      status: "PARSED",
      messageCount: savedCount,
    },
  });

  return {
    uploadId: upload.id,
    totalMessages: parsedMessages.length,
    savedMessages: savedCount,
  };
}

export async function getUploadWithMessages(uploadId: string) {
  return prisma.chatUpload.findUnique({
    where: { id: uploadId },
    include: {
      messages: {
        include: {
          parsedIntent: {
            include: {
              reviewTask: true,
            },
          },
        },
        orderBy: { messageIndex: "asc" },
      },
      campaign: true,
    },
  });
}

export async function getReviewQueue(filters?: {
  uploadId?: string;
  intentType?: string;
  status?: string;
}) {
  return prisma.reviewTask.findMany({
    where: {
      status: filters?.status || "PENDING",
      parsedIntent: {
        intentType: filters?.intentType,
        message: {
          uploadId: filters?.uploadId,
        },
      },
    },
    include: {
      parsedIntent: {
        include: {
          message: {
            include: {
              upload: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function reviewIntent(params: {
  reviewTaskId: string;
  action: "APPROVED" | "MODIFIED" | "REJECTED";
  reviewedData?: string;
  rejectionReason?: string;
  orderData?: {
    customerId?: string;
    campaignId: string;
    productId: string;
    quantity: number;
  };
}) {
  // 리뷰 태스크 + 관련 데이터 조회
  const task = await prisma.reviewTask.findUnique({
    where: { id: params.reviewTaskId },
    include: {
      parsedIntent: {
        include: { message: { include: { upload: true } } },
      },
    },
  });
  if (!task) throw new Error("ReviewTask not found");

  const isApproval =
    params.action === "APPROVED" || params.action === "MODIFIED";
  const isOrderIntent = task.parsedIntent.intentType === "ORDER";

  let resultOrderId: string | undefined;
  let customerMatched = true;

  // ORDER 의도 승인 시 주문 생성 시도
  if (isApproval && isOrderIntent && params.orderData) {
    const { campaignId, productId, quantity } = params.orderData;
    let customerId = params.orderData.customerId;

    // customerId 미지정 시 ChatAlias로 자동 매칭
    if (!customerId) {
      const sender = task.parsedIntent.message.sender;
      const alias = await prisma.chatAlias.findUnique({
        where: { alias: sender },
      });
      if (alias) {
        customerId = alias.customerId;
      } else {
        customerMatched = false;
      }
    }

    if (customerId) {
      const { createOrder } = await import("@/lib/services/order.service");
      const order = await createOrder({
        customerId,
        campaignId,
        items: [{ productId, quantity }],
        source: "CHAT_PARSE",
        sourceMessageId: task.parsedIntent.messageId,
      });
      resultOrderId = order.id;
    }
  }

  const updated = await prisma.reviewTask.update({
    where: { id: params.reviewTaskId },
    data: {
      status: params.action,
      reviewedData: params.reviewedData,
      rejectionReason: params.rejectionReason,
      reviewedAt: new Date(),
      resultOrderId,
    },
  });

  return {
    ...updated,
    orderCreated: !!resultOrderId,
    resultOrderId,
    customerMatched,
  };
}
