import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // 고객 생성
  const customer1 = await prisma.customer.create({
    data: {
      name: "홍길동",
      phone: "010-1234-5678",
      address: "서울시 강남구 테헤란로 123",
      depositBalance: 50000,
      aliases: {
        create: [
          { alias: "홍길동", source: "manual" },
          { alias: "길동이네", source: "manual" },
        ],
      },
    },
  });

  const customer2 = await prisma.customer.create({
    data: {
      name: "김영희",
      phone: "010-2345-6789",
      address: "서울시 마포구 월드컵로 45",
      depositBalance: 30000,
      aliases: {
        create: [{ alias: "김영희", source: "manual" }],
      },
    },
  });

  const customer3 = await prisma.customer.create({
    data: {
      name: "이철수",
      phone: "010-3456-7890",
      depositBalance: 0,
      aliases: {
        create: [{ alias: "철수아빠", source: "manual" }],
      },
    },
  });

  // 예치금 원장 초기 데이터
  await prisma.depositLedger.create({
    data: {
      customerId: customer1.id,
      type: "DEPOSIT",
      amount: 50000,
      balance: 50000,
      description: "초기 예치금 등록 (엑셀 이관)",
    },
  });

  await prisma.depositLedger.create({
    data: {
      customerId: customer2.id,
      type: "DEPOSIT",
      amount: 30000,
      balance: 30000,
      description: "초기 예치금 등록 (엑셀 이관)",
    },
  });

  // 캠페인 생성
  const campaign1 = await prisma.campaign.create({
    data: {
      title: "3월 사과 공구",
      description: "경북 영주 부사 사과 공동구매",
      status: "ACTIVE",
      startDate: new Date("2026-03-15"),
      endDate: new Date("2026-03-22"),
      products: {
        create: [
          {
            name: "부사 사과",
            price: 25000,
            unit: "박스",
            options: {
              create: [
                { name: "5kg", priceAdjustment: 0 },
                { name: "10kg", priceAdjustment: 20000 },
              ],
            },
          },
        ],
      },
    },
    include: { products: { include: { options: true } } },
  });

  const campaign2 = await prisma.campaign.create({
    data: {
      title: "3월 한우 공구",
      description: "횡성 한우 1++ 등급",
      status: "ACTIVE",
      startDate: new Date("2026-03-18"),
      endDate: new Date("2026-03-25"),
      products: {
        create: [
          {
            name: "한우 등심",
            price: 50000,
            unit: "팩",
          },
          {
            name: "한우 갈비",
            price: 45000,
            unit: "팩",
          },
        ],
      },
    },
    include: { products: true },
  });

  // 샘플 주문
  const product1 = campaign1.products[0];
  const option5kg = product1.options[0];

  await prisma.order.create({
    data: {
      orderNumber: "ORD-20260318-A1B2",
      customerId: customer1.id,
      campaignId: campaign1.id,
      status: "CONFIRMED",
      totalAmount: 50000,
      source: "MANUAL",
      items: {
        create: [
          {
            productId: product1.id,
            optionId: option5kg.id,
            quantity: 2,
            unitPrice: 25000,
            subtotal: 50000,
          },
        ],
      },
      statusHistory: {
        create: [
          { toStatus: "PENDING", reason: "주문 생성" },
          { fromStatus: "PENDING", toStatus: "CONFIRMED", reason: "운영자 확인" },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: "ORD-20260318-C3D4",
      customerId: customer2.id,
      campaignId: campaign1.id,
      status: "PENDING",
      totalAmount: 25000,
      source: "MANUAL",
      items: {
        create: [
          {
            productId: product1.id,
            optionId: option5kg.id,
            quantity: 1,
            unitPrice: 25000,
            subtotal: 25000,
          },
        ],
      },
      statusHistory: {
        create: [{ toStatus: "PENDING", reason: "주문 생성" }],
      },
    },
  });

  // 샘플 대화 업로드 (분석용)
  const sampleChat = `--------------- 2026년 3월 18일 월요일 ---------------
[운영자] [오후 1:00] 안녕하세요~ 3월 사과 공구 시작합니다! 경북 영주 부사 사과 5kg 25,000원 / 10kg 45,000원입니다. 주문은 이 채팅방에 남겨주세요~
[홍길동] [오후 1:15] 사과 5kg 2박스 주문합니다
[김영희] [오후 1:20] 저도 사과 1박스요
[철수아빠] [오후 1:25] 사과 맛있나요?
[운영자] [오후 1:30] 네 작년에 인기 많았어요~
[철수아빠] [오후 1:32] 그럼 저도 1박스 부탁드려요
[홍길동] [오후 2:00] 아 사과 2박스에서 3박스로 변경해주세요
[김영희] [오후 2:30] 입금했습니다 국민은행 김영희
[운영자] [오후 2:35] 네 확인했습니다!
[철수아빠] [오후 3:00] 예치금에서 빼주세요
[운영자] [오후 3:05] 철수아빠님 예치금 잔액이 0원이에요~
[철수아빠] [오후 3:10] 아 그럼 입금할게요
[홍길동] [오후 4:00] 주소 변경이요 - 서울시 서초구 반포대로 10`;

  await prisma.chatUpload.create({
    data: {
      filename: "sample-chat.txt",
      rawContent: sampleChat,
      uploadType: "ANALYSIS",
      status: "UPLOADED",
      messageCount: 0,
      campaignId: campaign1.id,
    },
  });

  console.log("Seed complete!");
  console.log(
    `Created: ${3} customers, ${2} campaigns, ${2} orders, sample chat upload`
  );
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
