"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Card, Page } from "@/components/Page";
import { MemberDot } from "@/components/MemberDot";
import type { Member } from "@/lib/types";
import { useToday } from "@/lib/useToday";

export default function FamilyPage() {
  const { members, me, sharedColor, reload } = useFamily();
  const isAdmin = !!me?.is_admin;

  async function setShared(color: string) {
    await createClient().from("settings").upsert({ key: "shared_color", value: color });
    await reload();
  }

  return (
    <Page title="Familjen">
      <div className="grid gap-3">
        {members.map((m) => (
          <MemberRow key={m.id} member={m} isAdmin={isAdmin} onChange={reload} />
        ))}
        <Card className="flex items-center gap-3">
          <MemberDot color={sharedColor} size={24} />
          <p className="flex-1 font-semibold">Gemensamt</p>
          {isAdmin && (
            <input type="color" value={sharedColor} onChange={(e) => setShared(e.target.value)}
              aria-label="Färg för gemensamt" className="h-9 w-12" />
          )}
        </Card>
      </div>
    </Page>
  );
}

function MemberRow({ member, isAdmin, onChange }: { member: Member; isAdmin: boolean; onChange: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(member.email ?? "");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function setColor(color: string) {
    await createClient().from("members").update({ color }).eq("id", member.id);
    await onChange();
  }

  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/create-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: member.id, email, password }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg(json.error ?? "Något gick fel");
    setMsg(`Klart! ${member.name} loggar in med ${email} och lösenordet du valde.`);
    setPassword("");
    await onChange();
  }

  const now = useToday();
  const age = member.birth_year && now ? now.getFullYear() - member.birth_year : null;

  return (
    <Card>
      <div className="flex items-center gap-3">
        <MemberDot color={member.color} size={24} />
        <div className="flex-1">
          <p className="font-semibold">
            {member.name} {member.is_admin && <span className="text-xs font-normal text-stone-500">· admin</span>}
          </p>
          <p className="text-sm text-stone-500">
            {age !== null ? `${age} år · ` : ""}
            {member.user_id ? "Har konto" : "Inget konto än"}
          </p>
        </div>
        {isAdmin && (
          <>
            <input type="color" value={member.color} onChange={(e) => setColor(e.target.value)}
              aria-label={`Färg för ${member.name}`} className="h-9 w-12" />
            {!member.user_id && (
              <button onClick={() => setOpen(!open)} className="text-sm font-semibold text-blue-600">
                {open ? "Stäng" : "Skapa konto"}
              </button>
            )}
          </>
        )}
      </div>
      {open && !member.user_id && (
        <form onSubmit={createAccount} className="grid gap-2 mt-3">
          <input type="email" required placeholder="E-post" value={email} onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-2 text-base" />
          <input type="text" required minLength={6} placeholder="Startlösenord (minst 6 tecken)" value={password}
            onChange={(e) => setPassword(e.target.value)} className="rounded-xl border border-stone-300 px-3 py-2 text-base" />
          <button disabled={busy} className="rounded-xl bg-stone-900 text-white py-2 font-semibold disabled:opacity-60">
            {busy ? "Skapar…" : `Skapa konto åt ${member.name}`}
          </button>
        </form>
      )}
      {msg && <p className="text-sm mt-2">{msg}</p>}
    </Card>
  );
}
