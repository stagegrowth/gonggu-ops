import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get("search") || undefined;

  try {
    const customers = await prisma.customer.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search } },
              { aliases: { some: { alias: { contains: search } } } },
            ],
          }
        : undefined,
      include: {
        aliases: true,
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(customers);
  } catch (error) {
    console.error("Customer list error:", error);
    return NextResponse.json({ error: "조회 실패" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, phone, address, memo, aliases } = body;

    if (!name) {
      return NextResponse.json(
        { error: "고객 이름은 필수입니다." },
        { status: 400 }
      );
    }

    const customer = await prisma.customer.create({
      data: {
        name,
        phone,
        address,
        memo,
        aliases: aliases
          ? {
              create: (aliases as string[]).map((a) => ({
                alias: a,
                source: "manual",
              })),
            }
          : undefined,
      },
      include: { aliases: true },
    });

    return NextResponse.json(customer, { status: 201 });
  } catch (error) {
    console.error("Customer create error:", error);
    return NextResponse.json({ error: "생성 실패" }, { status: 500 });
  }
}
