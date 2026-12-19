"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Chip } from "@/components/EventForm";
import { MemberDot } from "@/components/MemberDot";
import { Card, Page } from "@/components/Page";
import { Sheet } from "@/components/Sheet";
import { ShoppingListView } from "@/components/ShoppingListView";
import { notify } from "@/lib/notify";
import type { ShoppingItem, ShoppingList } from "@/lib/types";

type Counts = Record<string, { total: number; checked: number }>;

export default function ShoppingPage() {
  const { members } = useFamily();
  const [lists, setLists] = useState<ShoppingList[] | null>(null);
  const [counts, setCounts] = useState<Counts>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ copyFrom?: ShoppingList } | null>(null);
  const [showDone, setShowDone] = useState(false);

  const reload = useCallback(async () => {
    const sb = createClient();
    const [l, i] = await Promise.all([
      sb.from("shopping_lists").select("*").order("created_at", { ascending: false }),
      sb.from("shopping_items").select("list_id,checked"),
    ]);
    setLists((l.data ?? []) as ShoppingList[]);
    const c: Counts = {};
    for (const it of (i.data ?? []) as Pick<ShoppingItem, "list_id" | "checked">[]) {
      c[it.list_id] ??= { total: 0, checked: 0 };
      c[it.list_id].total++;
      if (it.checked) c[it.list_id].checked++;
    }
    setCounts(c);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar listor vid start
    void reload();
  }, [reload]);

  const open = lists?.find((l) => l.id === openId);
  if (open) {
    return (
      <ShoppingListView list={open} onBack={() => { setOpenId(null); void reload(); }} onChanged={reload}
        onCopy={() => setCreating({ copyFrom: open })} onDeleted={() => { setOpenId(null); void reload(); }}>
        {creating && <NewListSheet copyFrom={creating.copyFrom} onClose={() => setCreating(null)}
          onCreated={async (id) => { setCreating(null); await reload(); setOpenId(id); }} />}
      </ShoppingListView>
    );
  }

  const active = (lists ?? []).filter((l) => !l.done);
  const done = (lists ?? []).filter((l) => l.done);
  const member = (id: string | null) => members.find((m) => m.id === id);

  const Row = ({ l }: { l: ShoppingList }) => {
    const c = counts[l.id] ?? { total: 0, checked: 0 };
    const r = member(l.responsible_id);
    return (
      <button onClick={() => setOpenId(l.id)} className="w-full text-left">
        <Card className="flex items-center gap-3">
          {r ? <MemberDot color={r.color} size={14} /> : <span className="w-3.5" />}
          <div className="flex-1">
            <p className="font-semibold">{l.name}</p>
            <p className="text-xs text-stone-500">
              {r ? `Ansvarig: ${r.name}` : "Ingen ansvarig"}
              {l.due_date ? ` · till ${l.due_date}` : ""}
            </p>
          </div>
          <span className="text-sm text-stone-500">{c.checked}/{c.total}</span>
        </Card>
      </button>
    );
  };

  return (
    <Page title="Inköpslistor">
      <Link href="/mat" className="text-sm text-blue-600 -mt-2 mb-3 inline-block">‹ Matsedel</Link>
      <button onClick={() => setCreating({})} className="mb-4 w-full rounded-xl bg-stone-900 text-white py-3 font-semibold">
        + Ny inköpslista
      </button>
      {lists === null && <p className="text-stone-500">Laddar…</p>}
      {lists && active.length === 0 && <p className="text-stone-500 mb-4">Inga aktiva listor.</p>}
      <div className="grid gap-2">{active.map((l) => <Row key={l.id} l={l} />)}</div>

      {done.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowDone(!showDone)} className="text-sm font-semibold text-stone-600 mb-2">
            {showDone ? "▾" : "▸"} Gamla listor ({done.length}) – öppna och kopiera
          </button>
          {showDone && <div className="grid gap-2 opacity-80">{done.map((l) => <Row key={l.id} l={l} />)}</div>}
        </div>
      )}

      {creating && <NewListSheet copyFrom={creating.copyFrom} onClose={() => setCreating(null)}
        onCreated={async (id) => { setCreating(null); await reload(); setOpenId(id); }} />}
    </Page>
  );
}

function NewListSheet({ copyFrom, onClose, onCreated }: {
  copyFrom?: ShoppingList; onClose: () => void; onCreated: (id: string) => Promise<void>;
}) {
  const { members, me } = useFamily();
  const today = new Date().toLocaleDateString("sv-SE", { day: "numeric", month: "short" });
  const [name, setName] = useState(copyFrom ? `${copyFrom.name.replace(/\s\(\d+ \w+\.?\)$/, "")} (${today})` : "");
  const [responsible, setResponsible] = useState<string | null>(copyFrom?.responsible_id ?? me?.id ?? null);
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const sb = createClient();
    if (copyFrom) {
      const { data, error } = await sb.rpc("copy_shopping_list", { source: copyFrom.id, new_name: name.trim(), responsible });
      if (error) return setError(error.message);
      if (due) await sb.from("shopping_lists").update({ due_date: due }).eq("id", data);
      if (responsible) notify("shopping", data as string);
      return onCreated(data as string);
    }
    const { data, error } = await sb.from("shopping_lists")
      .insert({ name: name.trim(), responsible_id: responsible, due_date: due || null, created_by: me?.id })
      .select("id").single();
    if (error) return setError(error.message);
    if (responsible) notify("shopping", data.id);
    await onCreated(data.id);
  }

  return (
    <Sheet title={copyFrom ? `Kopiera "${copyFrom.name}"` : "Ny inköpslista"} onClose={onClose}>
      <form onSubmit={create} className="grid gap-4">
        {copyFrom && <p className="text-sm text-stone-500">Alla varor följer med, utan bockar. Du kan ändra listan efteråt.</p>}
        <input required autoFocus placeholder="Namn, t.ex. Veckohandling" value={name} onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-base" />
        <div>
          <p className="text-sm font-medium mb-2">Vem är ansvarig för att handla?</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <Chip key={m.id} active={responsible === m.id} color={m.color} label={m.name} onClick={() => setResponsible(m.id)} />
            ))}
          </div>
        </div>
        <label className="text-sm grid gap-1">
          Handlas senast (valfritt)
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-base bg-white" />
        </label>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button className="rounded-xl bg-stone-900 text-white py-3 font-semibold">{copyFrom ? "Skapa kopia" : "Skapa lista"}</button>
      </form>
    </Sheet>
  );
}
