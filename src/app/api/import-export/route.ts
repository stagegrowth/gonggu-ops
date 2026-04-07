import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  parseExcelFile,
  generateExcelFile,
  mapColumns,
  CUSTOMER_COLUMN_MAP,
  DEPOSIT_COLUMN_MAP,
  DEPOSIT_TYPE_MAP,
} from "@/lib/utils/excel";

// ─── POST: Import ───

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const importType = formData.get("importType") as string | null;

    if (!file) {
      return NextResponse.json({ error: "파일이 필요합니다." }, { status: 400 });
    }
    if (!importType || !["customers", "orders", "deposits"].includes(importType)) {
      return NextResponse.json(
        { error: "유효한 importType이 필요합니다. (customers, orders, deposits)" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const sheets = parseExcelFile(buffer);

    if (sheets.length === 0 || sheets[0].rows.length === 0) {
      return NextResponse.json(
        { error: "파일에 데이터가 없습니다." },
        { status: 400 }
      );
    }

    const rows = sheets[0].rows;

    let result;
    switch (importType) {
      case "customers":
        result = await importCustomers(rows);
        break;
      case "deposits":
        result = await importDeposits(rows);
        break;
      case "orders":
        return NextResponse.json(
          { error: "주문 가져오기는 아직 지원되지 않습니다. 대화 파싱을 이용해주세요." },
          { status: 400 }
        );
      default:
        return NextResponse.json({ error: "지원하지 않는 유형입니다." }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "가져오기 실패" },
      { status: 500 }
    );
  }
}

async function importCustomers(rows: Record<string, unknown>[]) {
  const errors: Array<{ row: number; message: string }> = [];
  let successCount = 0;
  let skipCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 2; // header is row 1
    const mapped = mapColumns(rows[i], CUSTOMER_COLUMN_MAP);

    const name = String(mapped.name || "").trim();
    if (!name) {
      errors.push({ row: rowNum, message: "이름이 비어있습니다." });
      continue;
    }

    // Check for duplicates by name + phone
    const phone = String(mapped.phone || "").trim() || null;
    const existing = await prisma.customer.findFirst({
      where: { name, ...(phone ? { phone } : {}) },
    });

    if (existing) {
      skipCount++;
      // Still create alias if provided and customer exists
      const aliasValue = String(mapped.alias || "").trim();
      if (aliasValue) {
        try {
          await prisma.chatAlias.create({
            data: {
              customerId: existing.id,
              alias: aliasValue,
              source: "import",
            },
          });
        } catch {
          // Alias might already exist (unique constraint), ignore
        }
      }
      continue;
    }

    try {
      const aliasValue = String(mapped.alias || "").trim();
      await prisma.customer.create({
        data: {
          name,
          phone,
          address: String(mapped.address || "").trim() || null,
          memo: String(mapped.memo || "").trim() || null,
          aliases: aliasValue
            ? {
                create: {
                  alias: aliasValue,
                  source: "import",
                },
              }
            : undefined,
        },
      });
      successCount++;
    } catch (error) {
      errors.push({
        row: rowNum,
        message: error instanceof Error ? error.message : "생성 실패",
      });
    }
  }

  return {
    importType: "customers",
    total: rows.length,
    success: successCount,
    skipped: skipCount,
    errorCount: errors.length,
    errors: errors.slice(0, 50), // Limit error details
  };
}

async function importDeposits(rows: Record<string, unknown>[]) {
  const errors: Array<{ row: number; message: string }> = [];
  let successCount = 0;
  let skipCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 2;
    const mapped = mapColumns(rows[i], DEPOSIT_COLUMN_MAP);

    const customerName = String(mapped.customerName || "").trim();
    if (!customerName) {
      errors.push({ row: rowNum, message: "고객명이 비어있습니다." });
      continue;
    }

    // Lookup customer by name
    const customer = await prisma.customer.findFirst({
      where: { name: customerName },
    });

    if (!customer) {
      skipCount++;
      errors.push({
        row: rowNum,
        message: `고객 "${customerName}"을(를) 찾을 수 없습니다.`,
      });
      continue;
    }

    const rawType = String(mapped.type || "").trim();
    const type = DEPOSIT_TYPE_MAP[rawType] || rawType.toUpperCase();
    if (!["DEPOSIT", "WITHDRAW", "REFUND", "ADJUSTMENT"].includes(type)) {
      errors.push({
        row: rowNum,
        message: `유효하지 않은 구분: "${rawType}"`,
      });
      continue;
    }

    const amount = Number(mapped.amount);
    if (!amount || isNaN(amount) || amount <= 0) {
      errors.push({
        row: rowNum,
        message: `유효하지 않은 금액: "${mapped.amount}"`,
      });
      continue;
    }

    const description = String(mapped.description || "").trim() || "엑셀 가져오기";

    try {
      // Calculate new balance
      const currentBalance = customer.depositBalance;
      const isPositive = type === "DEPOSIT" || type === "REFUND";
      const signedAmount = isPositive ? amount : -amount;
      const newBalance = currentBalance + signedAmount;

      if (newBalance < 0) {
        errors.push({
          row: rowNum,
          message: `잔액 부족: 현재 ${currentBalance}원, 차감 ${amount}원`,
        });
        continue;
      }

      await prisma.$transaction([
        prisma.depositLedger.create({
          data: {
            customerId: customer.id,
            type,
            amount: signedAmount,
            balance: newBalance,
            description,
          },
        }),
        prisma.customer.update({
          where: { id: customer.id },
          data: { depositBalance: newBalance },
        }),
      ]);

      successCount++;
    } catch (error) {
      errors.push({
        row: rowNum,
        message: error instanceof Error ? error.message : "처리 실패",
      });
    }
  }

  return {
    importType: "deposits",
    total: rows.length,
    success: successCount,
    skipped: skipCount,
    errorCount: errors.length,
    errors: errors.slice(0, 50),
  };
}

// ─── GET: Export ───

export async function GET(req: NextRequest) {
  try {
    const type = req.nextUrl.searchParams.get("type");
    const campaignId = req.nextUrl.searchParams.get("campaignId") || undefined;
    const format = req.nextUrl.searchParams.get("format") || "xlsx";

    if (!type) {
      return NextResponse.json(
        { error: "type 파라미터가 필요합니다." },
        { status: 400 }
      );
    }

    let data: Record<string, unknown>[];
    let filename: string;

    switch (type) {
      case "orders":
        ({ data, filename } = await exportOrders(campaignId));
        break;
      case "customers":
        ({ data, filename } = await exportCustomers());
        break;
      case "deposits":
        ({ data, filename } = await exportDeposits());
        break;
      case "settlement":
        if (!campaignId) {
          return NextResponse.json(
            { error: "캠페인 정산에는 campaignId가 필요합니다." },
            { status: 400 }
          );
        }
        ({ data, filename } = await exportSettlement(campaignId));
        break;
      default:
        return NextResponse.json(
          { error: "지원하지 않는 type입니다." },
          { status: 400 }
        );
    }

    if (format !== "xlsx") {
      return NextResponse.json(
        { error: "현재 xlsx 형식만 지원합니다." },
        { status: 400 }
      );
    }

    const buffer = generateExcelFile(data, type);
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const fullFilename = `${filename}_${dateStr}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fullFilename)}`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "내보내기 실패" },
      { status: 500 }
    );
  }
}

async function exportOrders(campaignId?: string) {
  const orders = await prisma.order.findMany({
    where: campaignId ? { campaignId } : undefined,
    include: {
      customer: true,
      campaign: true,
      items: { include: { product: true, option: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const data = orders.map((order) => ({
    주문번호: order.orderNumber,
    고객명: order.customer.name,
    연락처: order.customer.phone || "",
    캠페인: order.campaign.title,
    상태: order.status,
    상품: order.items
      .map(
        (item) =>
          `${item.product.name}${item.option ? `(${item.option.name})` : ""} x${item.quantity}`
      )
      .join(", "),
    총금액: order.totalAmount,
    배송지: order.shippingAddress || "",
    메모: order.memo || "",
    주문일: order.createdAt.toISOString().slice(0, 10),
  }));

  return { data, filename: "주문목록" };
}

async function exportCustomers() {
  const customers = await prisma.customer.findMany({
    include: {
      aliases: true,
      _count: { select: { orders: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const data = customers.map((c) => ({
    이름: c.name,
    연락처: c.phone || "",
    주소: c.address || "",
    카톡닉네임: c.aliases.map((a) => a.alias).join(", "),
    주문수: c._count.orders,
    예치금잔액: c.depositBalance,
    메모: c.memo || "",
    등록일: c.createdAt.toISOString().slice(0, 10),
  }));

  return { data, filename: "고객목록" };
}

async function exportDeposits() {
  const ledger = await prisma.depositLedger.findMany({
    include: { customer: true },
    orderBy: { createdAt: "desc" },
  });

  const typeLabel: Record<string, string> = {
    DEPOSIT: "충전",
    WITHDRAW: "차감",
    REFUND: "환불",
    ADJUSTMENT: "조정",
  };

  const data = ledger.map((entry) => ({
    고객명: entry.customer.name,
    구분: typeLabel[entry.type] || entry.type,
    금액: entry.amount,
    잔액: entry.balance,
    설명: entry.description,
    일시: entry.createdAt.toISOString().slice(0, 19).replace("T", " "),
  }));

  return { data, filename: "예치금내역" };
}

async function exportSettlement(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
  });

  if (!campaign) {
    throw new Error("캠페인을 찾을 수 없습니다.");
  }

  const orders = await prisma.order.findMany({
    where: { campaignId },
    include: {
      customer: true,
      items: { include: { product: true, option: true } },
      payments: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const data = orders.map((order) => {
    const paidAmount = order.payments
      .filter((p) => p.status === "CONFIRMED")
      .reduce((sum, p) => sum + p.amount, 0);

    return {
      주문번호: order.orderNumber,
      고객명: order.customer.name,
      상태: order.status,
      상품내역: order.items
        .map(
          (item) =>
            `${item.product.name}${item.option ? `(${item.option.name})` : ""} x${item.quantity}`
        )
        .join(", "),
      주문금액: order.totalAmount,
      결제금액: paidAmount,
      미결제금액: order.totalAmount - paidAmount,
      주문일: order.createdAt.toISOString().slice(0, 10),
    };
  });

  const safeName = campaign.title.replace(/[^가-힣a-zA-Z0-9]/g, "_");
  return { data, filename: `캠페인정산_${safeName}` };
}
