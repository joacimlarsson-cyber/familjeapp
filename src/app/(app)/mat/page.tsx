"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Chip } from "@/components/EventForm";
import { MemberDot } from "@/components/MemberDot";
import { Card, Page } from "@/components/Page";
import { Sheet } from "@/components/Sheet";
import { useToday } from "@/lib/useToday";
import { useMeals } from "@/lib/useMeals";
import { addDays, formatDayLong, isoDate, sameDay, startOfWeek, weekNumber, WEEKDAYS } from "@/lib/dates";
import type { Meal, MealDefault } from "@/lib/types";

export default function MealPage() {
  const today = useToday();
  const { members, me } = useFamily();
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState<Date | null>(null);
  const [editDefaults, setEditDefaults] = useState(false);

  const weekStart = today ? addDays(startOfWeek(today), offset * 7) : null;
  const from = weekStart ? isoDate(weekStart) : null;

  const { meals, defaults, reload } = useMeals(from);

  if (!today || !weekStart) return <Page title="Mat"><p className="text-stone-500">Laddar…</p></Page>;

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const mealOn = (d: Date) => meals.find((m) => m.date === isoDate(d));
  const cookOn = (d: Date) => {
    const meal = mealOn(d);
    if (meal) return meal.cook_id; // en sparad dag gäller före standardschemat
    return defaults.find((x) => x.weekday === d.getDay())?.member_id ?? null;
  };
  const member = (id: string | null) => members.find((m) => m.id === id);

  return (
    <Page title="Mat">
      <Link href="/inkop">
        <Card className="mb-4 flex items-center justify-between">
          <span className="font-semibold">🛒 Inköpslistor</span>
          <span className="text-stone-400">›</span>
        </Card>
      </Link>

      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setOffset(offset - 1)} className="rounded-full bg-white px-3 py-1 shadow-sm" aria-label="Förra veckan">‹</button>
        <p className="font-semibold">Matsedel vecka {weekNumber(weekStart)}</p>
        <button onClick={() => setOffset(offset + 1)} className="rounded-full bg-white px-3 py-1 shadow-sm" aria-label="Nästa vecka">›</button>
      </div>

      <div className="grid gap-2">
        {days.map((d) => {
          const meal = mealOn(d);
          const cook = member(cookOn(d));
          const isToday = sameDay(d, today);
          const isMine = !!me && cook?.id === me.id;
          return (
            <button key={d.toISOString()} onClick={() => setEditing(d)}
              className={`rounded-2xl bg-white p-3 text-left shadow-sm ${isToday ? "ring-2 ring-red-400" : ""}`}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{isToday ? "Idag – " : ""}{formatDayLong(d)}</span>
                {isMine && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Du lagar</span>}
              </div>
              <div className="mt-1 flex items-center gap-2">
                {cook ? <MemberDot color={cook.color} /> : <span className="text-stone-300">○</span>}
                <span className="text-sm">{cook ? cook.name : "Ingen ansvarig"}</span>
                <span className="text-sm text-stone-500 truncate">· {meal?.dish || "Inget bestämt"}</span>
              </div>
            </button>
          );
        })}
      </div>

      {me?.is_admin && (
        <button onClick={() => setEditDefaults(true)} className="mt-4 w-full rounded-xl border border-stone-300 bg-white py-3 text-sm font-semibold">
          ⚙️ Ändra vem som lagar mat vilken veckodag
        </button>
      )}

      {editing && (
        <MealSheet date={editing} meal={mealOn(editing)} cookId={cookOn(editing)} onClose={() => setEditing(null)} onSaved={reload} />
      )}
      {editDefaults && <DefaultsSheet defaults={defaults} onClose={() => setEditDefaults(false)} onSaved={reload} />}
    </Page>
  );
}

function MealSheet({ date, meal, cookId, onClose, onSaved }: {
  date: Date; meal?: Meal; cookId: string | null; onClose: () => void; onSaved: () => Promise<void>;
}) {
  const { members, me } = useFamily();
  const [cook, setCook] = useState<string | null>(cookId);
  const [dish, setDish] = useState(meal?.dish ?? "");
  const [notes, setNotes] = useState(meal?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().from("meals").upsert({
      date: isoDate(date), cook_id: cook, dish: dish.trim() || null, notes: notes.trim() || null,
      updated_by: me?.id, updated_at: new Date().toISOString(),
    });
    if (error) return setError(error.message);
    await onSaved();
    onClose();
  }

  return (
    <Sheet title={formatDayLong(date)} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4">
        <div>
          <p className="text-sm font-medium mb-2">Vem lagar maten?</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <Chip key={m.id} active={cook === m.id} color={m.color} label={m.name} onClick={() => setCook(m.id)} />
            ))}
            <Chip active={cook === null} color="#d6d3d1" label="Ingen" onClick={() => setCook(null)} />
          </div>
        </div>
        <input placeholder="Vad blir det? T.ex. Tacos" value={dish} onChange={(e) => setDish(e.target.value)}
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-base" />
        <textarea placeholder="Anteckning (valfritt)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-base" />
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button className="rounded-xl bg-stone-900 text-white py-3 font-semibold">Spara</button>
      </form>
    </Sheet>
  );
}

function DefaultsSheet({ defaults, onClose, onSaved }: { defaults: MealDefault[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const { members } = useFamily();
  const [map, setMap] = useState<Record<number, string | null>>(
    Object.fromEntries(defaults.map((d) => [d.weekday, d.member_id])),
  );

  async function save() {
    const rows = [0, 1, 2, 3, 4, 5, 6].map((w) => ({ weekday: w, member_id: map[w] ?? null }));
    await createClient().from("meal_defaults").upsert(rows);
    await onSaved();
    onClose();
  }

  return (
    <Sheet title="Matansvar per veckodag" onClose={onClose}>
      <p className="text-sm text-stone-500 mb-3">Gäller alla veckor. En enskild dag kan alltid ändras i matsedeln.</p>
      <div className="grid gap-2">
        {[1, 2, 3, 4, 5, 6, 0].map((w) => (
          <label key={w} className="flex items-center gap-3">
            <span className="w-20 capitalize text-sm">{WEEKDAYS[w]}</span>
            <select value={map[w] ?? ""} onChange={(e) => setMap({ ...map, [w]: e.target.value || null })}
              className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-base bg-white">
              <option value="">Ingen</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
        ))}
      </div>
      <button onClick={save} className="mt-4 w-full rounded-xl bg-stone-900 text-white py-3 font-semibold">Spara</button>
    </Sheet>
  );
}
