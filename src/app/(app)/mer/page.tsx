"use client";

import Link from "next/link";
import { useFamily } from "@/components/FamilyProvider";
import { Card, Page } from "@/components/Page";
import { PushToggle } from "@/components/PushToggle";

const links = [
  { href: "/pengar", icon: "💰", label: "Skulder", text: "Vem är skyldig vem" },
  { href: "/arbeten", icon: "🛠️", label: "Planerade arbeten", text: "Renoveringar och projekt i huset" },
  { href: "/inkop", icon: "🛒", label: "Inköpslistor", text: "Aktiva och gamla listor" },
  { href: "/familj", icon: "👨‍👩‍👧‍👦", label: "Familjen", text: "Färger och konton" },
  { href: "/profil", icon: "🙂", label: "Mitt konto", text: "Byt lösenord, logga ut" },
];

export default function MorePage() {
  const { me } = useFamily();
  return (
    <Page title="Mer">
      <div className="grid gap-2 mb-6">
        {links.map((l) => (
          <Link key={l.href} href={l.href}>
            <Card className="flex items-center gap-3">
              <span className="text-2xl">{l.icon}</span>
              <div className="flex-1">
                <p className="font-semibold">{l.label}</p>
                <p className="text-xs text-stone-500">{l.href === "/familj" && !me?.is_admin ? "Se hela familjen" : l.text}</p>
              </div>
              <span className="text-stone-400">›</span>
            </Card>
          </Link>
        ))}
      </div>
      <Card>
        <h2 className="font-semibold mb-2">🔔 Notiser</h2>
        <PushToggle />
      </Card>
    </Page>
  );
}
