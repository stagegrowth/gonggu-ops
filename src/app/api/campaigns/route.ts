import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const campaigns = await prisma.campaign.findMany({
      include: {
        products: { include: { options: true } },
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(campaigns);
  } catch (error) {
    console.error("Campaign list error:", error);
    return NextResponse.json({ error: "조회 실패" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, description, status, startDate, endDate, products } = body;

    if (!title) {
      return NextResponse.json(
        { error: "캠페인 제목은 필수입니다." },
        { status: 400 }
      );
    }

    const campaign = await prisma.campaign.create({
      data: {
        title,
        description,
        status: status || "DRAFT",
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        products: products
          ? {
              create: products.map(
                (p: {
                  name: string;
                  price: number;
                  unit?: string;
                  options?: Array<{
                    name: string;
                    priceAdjustment?: number;
                  }>;
                }) => ({
                  name: p.name,
                  price: p.price,
                  unit: p.unit || "개",
                  options: p.options
                    ? {
                        create: p.options.map((o) => ({
                          name: o.name,
                          priceAdjustment: o.priceAdjustment || 0,
                        })),
                      }
                    : undefined,
                })
              ),
            }
          : undefined,
      },
      include: {
        products: { include: { options: true } },
      },
    });

    return NextResponse.json(campaign, { status: 201 });
  } catch (error) {
    console.error("Campaign create error:", error);
    return NextResponse.json({ error: "생성 실패" }, { status: 500 });
  }
}
