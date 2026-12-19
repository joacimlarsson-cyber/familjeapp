"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUnreadChat } from "@/lib/useUnreadChat";

const tabs = [
  { href: "/", label: "Hem", icon: "🏠", match: ["/"] },
  { href: "/stadning", label: "Städning", icon: "🧹", match: ["/stadning"] },
  { href: "/kalender", label: "Kalender", icon: "📅", match: ["/kalender"] },
  { href: "/mat", label: "Mat", icon: "🍝", match: ["/mat", "/inkop"] },
  { href: "/chatt", label: "Chatt", icon: "💬", match: ["/chatt"] },
  { href: "/mer", label: "Mer", icon: "☰", match: ["/mer", "/pengar", "/arbeten", "/familj", "/profil"] },
];

export function TabBar() {
  const path = usePathname();
  const unread = useUnreadChat(path.startsWith("/chatt"));
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-stone-200 safe-bottom">
      <ul className="mx-auto max-w-lg grid grid-cols-6">
        {tabs.map((t) => {
          const active = t.href === "/" ? path === "/" : t.match.some((m) => path.startsWith(m));
          return (
            <li key={t.href}>
              <Link href={t.href}
                className={`relative flex flex-col items-center py-2 text-[11px] ${active ? "text-stone-900 font-semibold" : "text-stone-500"}`}>
                <span className="text-xl leading-6" aria-hidden>{t.icon}</span>
                {t.label}
                {t.href === "/chatt" && unread > 0 && (
                  <span className="absolute top-1 right-3 min-w-5 rounded-full bg-red-500 px-1 text-[10px] font-bold leading-5 text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
