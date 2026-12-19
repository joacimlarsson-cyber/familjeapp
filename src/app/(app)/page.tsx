"use client";

import Link from "next/link";
import { useFamily } from "@/components/FamilyProvider";
import { Card, Page } from "@/components/Page";
import { MemberDot } from "@/components/MemberDot";
import { useToday } from "@/lib/useToday";

function greeting(now: Date | null) {
  if (!now) return "Hej";
  const h = now.getHours();
  if (h < 10) return "God morgon";
  if (h < 18) return "Hej";
  return "God kväll";
}

export default function HomePage() {
  const { me, loading } = useFamily();
  const now = useToday();
  const today = now?.toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" });

  return (
    <Page title={loading ? "…" : `${greeting(now)}${me ? ", " + me.name : ""}!`}>
      <p className="text-stone-500 -mt-3 mb-5 first-letter:uppercase">{today}</p>

      {!loading && !me && (
        <Card className="mb-4 border border-amber-300 bg-amber-50">
          Ditt konto är inte kopplat till någon i familjen än. Be Joacim eller Madeleine lägga in din e-post under Familjen.
        </Card>
      )}

      <div className="grid gap-3">
        <Link href="/stadning">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">🧹 Min städning denna vecka</h2>
              {me && <MemberDot color={me.color} />}
            </div>
            <p className="text-sm text-stone-500 mt-1">Kommer i nästa steg: din dag, ditt lördagsområde och avbockning.</p>
          </Card>
        </Link>
        <Link href="/kalender">
          <Card>
            <h2 className="font-semibold">📅 Kommande veckan</h2>
            <p className="text-sm text-stone-500 mt-1">Kommer i nästa steg: familjens kalender med färger och Outlook.</p>
          </Card>
        </Link>
        <Card>
          <h2 className="font-semibold">🍝 Mat och inköp</h2>
          <p className="text-sm text-stone-500 mt-1">Kommer i steg 3.</p>
        </Card>
      </div>
    </Page>
  );
}
