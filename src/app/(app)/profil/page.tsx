"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Card, Page } from "@/components/Page";
import { MemberDot } from "@/components/MemberDot";

export default function ProfilePage() {
  const router = useRouter();
  const { me } = useFamily();
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().auth.updateUser({ password });
    setMsg(error ? "Kunde inte byta lösenord: " + error.message : "Lösenordet är bytt.");
    if (!error) setPassword("");
  }

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <Page title="Jag">
      {me && (
        <Card className="mb-4 flex items-center gap-3">
          <MemberDot color={me.color} size={28} />
          <div>
            <p className="font-semibold">{me.name}</p>
            <p className="text-sm text-stone-500">{me.is_admin ? "Administratör" : "Familjemedlem"}</p>
          </div>
        </Card>
      )}
      <Link href="/familj">
        <Card className="mb-4 flex items-center justify-between">
          <span className="font-semibold">👨‍👩‍👧‍👦 Familjen{me?.is_admin ? " – konton och färger" : ""}</span>
          <span className="text-stone-400">›</span>
        </Card>
      </Link>
      <Card className="mb-4">
        <form onSubmit={changePassword} className="grid gap-3">
          <h2 className="font-semibold">Byt lösenord</h2>
          <input type="password" minLength={6} required placeholder="Nytt lösenord (minst 6 tecken)" value={password}
            onChange={(e) => setPassword(e.target.value)} className="rounded-xl border border-stone-300 px-3 py-3 text-base" />
          <button className="rounded-xl bg-stone-900 text-white py-3 font-semibold">Spara</button>
          {msg && <p className="text-sm">{msg}</p>}
        </form>
      </Card>
      <button onClick={logout} className="w-full rounded-xl border border-stone-300 bg-white py-3 font-semibold text-red-600">
        Logga ut
      </button>
    </Page>
  );
}
