"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/Page";
import type { CleaningData } from "@/lib/useCleaning";

type Table = "cleaning_day_tasks" | "cleaning_areas";

/** Admin: ändra vardagsuppgifter och lördagsområden. */
export function CleaningSettings({ data, onChange }: { data: CleaningData; onChange: () => Promise<void> }) {
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <button onClick={() => setOpen(!open)} className="w-full flex justify-between font-semibold">
        ⚙️ Ändra städschemat <span>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="mt-4 grid gap-6">
          <EditList title="Uppgifter på sin vardag" table="cleaning_day_tasks" items={data.tasks} onChange={onChange} />
          <EditList title="Lördagsområden" table="cleaning_areas" items={data.areas} onChange={onChange} />
          <p className="text-xs text-stone-500">
            Rotationen flyttar alla ett steg varje måndag. Avbockningar sparas per vecka, så en ny vecka börjar alltid tom.
          </p>
        </div>
      )}
    </Card>
  );
}

function EditList({ title, table, items, onChange }: {
  title: string;
  table: Table;
  items: { id: string; name: string; sort_order: number }[];
  onChange: () => Promise<void>;
}) {
  const [newName, setNewName] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const order = Math.max(0, ...items.map((i) => i.sort_order)) + 1;
    await createClient().from(table).insert({ name: newName.trim(), sort_order: order });
    setNewName("");
    await onChange();
  }

  async function rename(id: string, name: string) {
    if (!name.trim()) return;
    await createClient().from(table).update({ name: name.trim() }).eq("id", id);
    await onChange();
  }

  async function remove(id: string, name: string) {
    if (!confirm(`Ta bort "${name}"?`)) return;
    await createClient().from(table).delete().eq("id", id);
    await onChange();
  }

  return (
    <div>
      <h3 className="text-sm font-semibold mb-2">{title}</h3>
      <ul className="grid gap-2">
        {items.map((i) => (
          <li key={i.id} className="flex gap-2">
            <input defaultValue={i.name} onBlur={(e) => e.target.value !== i.name && rename(i.id, e.target.value)}
              className="flex-1 rounded-lg border border-stone-300 px-2 py-1" />
            <button onClick={() => remove(i.id, i.name)} className="text-red-600 text-sm px-2" aria-label={`Ta bort ${i.name}`}>✕</button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex gap-2 mt-2">
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Lägg till…"
          className="flex-1 rounded-lg border border-stone-300 px-2 py-1" />
        <button className="rounded-lg bg-stone-900 text-white px-3 text-sm">Lägg till</button>
      </form>
    </div>
  );
}
