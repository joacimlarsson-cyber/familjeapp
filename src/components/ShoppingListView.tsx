"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { MemberDot } from "@/components/MemberDot";
import { Page } from "@/components/Page";
import type { ShoppingItem, ShoppingList } from "@/lib/types";
import { notify } from "@/lib/notify";

export function ShoppingListView({ list, onBack, onChanged, onCopy, onDeleted, children }: {
  list: ShoppingList;
  onBack: () => void;
  onChanged: () => Promise<void>;
  onCopy: () => void;
  onDeleted: () => void;
  children?: React.ReactNode;
}) {
  const { members, me } = useFamily();
  const [items, setItems] = useState<ShoppingItem[] | null>(null);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    const { data } = await createClient().from("shopping_items").select("*").eq("list_id", list.id)
      .order("sort_order").order("created_at");
    setItems((data ?? []) as ShoppingItem[]);
  }, [list.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar listans varor
    void reload();
  }, [reload]);

  const member = (id: string | null) => members.find((m) => m.id === id);
  const responsible = member(list.responsible_id);
  const canDelete = !!me && (me.is_admin || list.created_by === me.id || list.responsible_id === me.id);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const order = Math.max(0, ...(items ?? []).map((i) => i.sort_order)) + 1;
    await createClient().from("shopping_items").insert({ list_id: list.id, name: name.trim(), quantity: qty.trim() || null, sort_order: order });
    setName("");
    setQty("");
    inputRef.current?.focus();
    await reload();
  }

  async function toggle(item: ShoppingItem) {
    // Visa ändringen direkt, spara i bakgrunden
    setItems((prev) => prev?.map((i) => (i.id === item.id ? { ...i, checked: !i.checked, checked_by: me?.id ?? null } : i)) ?? null);
    await createClient().from("shopping_items").update(
      item.checked ? { checked: false, checked_by: null, checked_at: null } : { checked: true, checked_by: me?.id, checked_at: new Date().toISOString() },
    ).eq("id", item.id);
    await reload();
  }

  async function removeItem(item: ShoppingItem) {
    await createClient().from("shopping_items").delete().eq("id", item.id);
    await reload();
  }

  async function setDone(done: boolean) {
    await createClient().from("shopping_lists").update({ done }).eq("id", list.id);
    await onChanged();
  }

  async function setResponsible(id: string) {
    await createClient().from("shopping_lists").update({ responsible_id: id || null }).eq("id", list.id);
    if (id) notify("shopping", list.id);
    await onChanged();
  }

  async function deleteList() {
    if (!confirm(`Ta bort listan "${list.name}"?`)) return;
    await createClient().from("shopping_lists").delete().eq("id", list.id);
    onDeleted();
  }

  const todo = (items ?? []).filter((i) => !i.checked);
  const bought = (items ?? []).filter((i) => i.checked);

  return (
    <Page title={list.name}>
      <button onClick={onBack} className="text-sm text-blue-600 -mt-2 mb-3">‹ Alla listor</button>

      <div className="flex items-center gap-2 mb-4 text-sm">
        {responsible && <MemberDot color={responsible.color} />}
        <span>Ansvarig:</span>
        <select value={list.responsible_id ?? ""} onChange={(e) => setResponsible(e.target.value)}
          className="rounded-lg border border-stone-300 bg-white px-2 py-1">
          <option value="">Ingen</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        {list.due_date && <span className="text-stone-500">· senast {list.due_date}</span>}
      </div>

      {list.done && (
        <p className="mb-3 rounded-xl bg-green-50 border border-green-200 p-3 text-sm">
          Den här listan är klar. Kopiera den för att handla samma saker igen.
        </p>
      )}

      {!list.done && (
        <form onSubmit={add} className="flex gap-2 mb-4">
          <input ref={inputRef} placeholder="Lägg till vara" value={name} onChange={(e) => setName(e.target.value)}
            className="flex-1 min-w-0 rounded-xl border border-stone-300 px-3 py-2 text-base" />
          <input placeholder="Antal" value={qty} onChange={(e) => setQty(e.target.value)}
            className="w-20 rounded-xl border border-stone-300 px-3 py-2 text-base" />
          <button className="rounded-xl bg-stone-900 px-4 text-white font-semibold" aria-label="Lägg till">+</button>
        </form>
      )}

      {items === null && <p className="text-stone-500">Laddar…</p>}
      <ul className="grid gap-2">
        {todo.map((i) => <ItemRow key={i.id} item={i} onToggle={toggle} onRemove={removeItem} who={undefined} />)}
      </ul>
      {bought.length > 0 && (
        <>
          <p className="mt-5 mb-2 text-sm font-semibold text-stone-500">I korgen ({bought.length})</p>
          <ul className="grid gap-2">
            {bought.map((i) => <ItemRow key={i.id} item={i} onToggle={toggle} onRemove={removeItem} who={member(i.checked_by)?.name} />)}
          </ul>
        </>
      )}

      <div className="grid gap-2 mt-6">
        {!list.done ? (
          <button onClick={() => setDone(true)} className="rounded-xl bg-green-600 text-white py-3 font-semibold">✓ Klar – allt är handlat</button>
        ) : (
          <button onClick={() => setDone(false)} className="rounded-xl border border-stone-300 bg-white py-3 font-semibold">Öppna listan igen</button>
        )}
        <button onClick={onCopy} className="rounded-xl border border-stone-300 bg-white py-3 font-semibold">📋 Kopiera till ny lista</button>
        {canDelete && (
          <button onClick={deleteList} className="rounded-xl border border-red-200 bg-white py-3 font-semibold text-red-600">Ta bort listan</button>
        )}
      </div>
      {children}
    </Page>
  );
}

function ItemRow({ item, onToggle, onRemove, who }: {
  item: ShoppingItem; onToggle: (i: ShoppingItem) => void; onRemove: (i: ShoppingItem) => void; who?: string;
}) {
  return (
    <li className="flex items-center gap-2">
      <button onClick={() => onToggle(item)}
        className={`flex-1 flex items-center gap-3 rounded-xl border px-3 py-3 text-left ${item.checked ? "border-green-200 bg-green-50" : "border-stone-200 bg-white"}`}>
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${item.checked ? "border-green-600 bg-green-600 text-white" : "border-stone-300"}`}>
          {item.checked ? "✓" : ""}
        </span>
        <span className="flex-1">
          <span className={item.checked ? "line-through text-stone-500" : ""}>{item.name}</span>
          {item.quantity && <span className="ml-2 text-sm text-stone-500">{item.quantity}</span>}
          {who && <span className="block text-xs text-green-700">Plockad av {who}</span>}
        </span>
      </button>
      <button onClick={() => onRemove(item)} className="px-2 text-stone-400" aria-label={`Ta bort ${item.name}`}>✕</button>
    </li>
  );
}
