"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "대시보드", icon: "📊" },
  { href: "/chat/upload", label: "대화 업로드", icon: "💬" },
  { href: "/chat/review", label: "검수 큐", icon: "✅" },
  { href: "/chat/stats", label: "파서 통계", icon: "📈" },
  { href: "/campaigns", label: "공동구매", icon: "🛒" },
  { href: "/orders", label: "주문 관리", icon: "📦" },
  { href: "/payments", label: "입금 확인", icon: "💳" },
  { href: "/customers", label: "고객 관리", icon: "👥" },
  { href: "/deposits", label: "예치금", icon: "💰" },
  { href: "/import-export", label: "엑셀 관리", icon: "📑" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-56 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-4 border-b border-gray-200">
        <h1 className="text-lg font-bold text-blue-600">GongguMate</h1>
        <p className="text-xs text-gray-500">공동구매 운영 자동화</p>
      </div>
      <nav className="flex-1 p-2 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
