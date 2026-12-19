"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", label: "Hem", icon: "🏠" },
  { href: "/stadning", label: "Städning", icon: "🧹" },
  { href: "/kalender", label: "Kalender", icon: "📅" },
  { href: "/mat", label: "Mat", icon: "🍝" },
  { href: "/profil", label: "Jag", icon: "🙂" },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-stone-200 safe-bottom">
      <ul className="mx-auto max-w-lg grid grid-cols-5">
        {tabs.map((t) => {
          const active = t.href === "/" ? path === "/"
            : t.href === "/mat" ? path.startsWith("/mat") || path.startsWith("/inkop")
            : t.href === "/profil" ? path.startsWith("/profil") || path.startsWith("/familj")
            : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                className={`flex flex-col items-center py-2 text-xs ${active ? "text-stone-900 font-semibold" : "text-stone-500"}`}
              >
                <span className="text-xl leading-6" aria-hidden>{t.icon}</span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
