"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { MemberDot } from "@/components/MemberDot";
import { Sheet } from "@/components/Sheet";
import { buildRrule, parseRrule, type RepeatChoice } from "@/lib/recurrence";
import { isoDate, WEEKDAYS_SHORT } from "@/lib/dates";
import type { CalendarEvent } from "@/lib/types";

const input = "w-full rounded-xl border border-stone-300 px-3 py-2 text-base bg-white";
const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function combine(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = (time || "00:00").split(":").map(Number);
  return new Date(y, m - 1, d, h, min);
}

export function EventForm({ event, defaultDate, onClose, onSaved }: {
  event?: CalendarEvent;
  defaultDate: Date;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { members, me, sharedColor } = useFamily();
  const start0 = event ? new Date(event.starts_at) : new Date(defaultDate.getFullYear(), defaultDate.getMonth(), defaultDate.getDate(), 17, 0);
  const end0 = event ? new Date(event.ends_at) : new Date(start0.getTime() + 60 * 60 * 1000);
  const repeat0 = parseRrule(event?.rrule ?? null);

  const [title, setTitle] = useState(event?.title ?? "");
  const [memberId, setMemberId] = useState<string | null>(event ? event.member_id : (me?.id ?? null));
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const [startDate, setStartDate] = useState(isoDate(start0));
  const [startTime, setStartTime] = useState(hhmm(start0));
  const [endDate, setEndDate] = useState(isoDate(end0));
  const [endTime, setEndTime] = useState(hhmm(end0));
  const [repeat, setRepeat] = useState<RepeatChoice>(repeat0.repeat);
  const [weekdays, setWeekdays] = useState<number[]>(repeat0.weekdays.length ? repeat0.weekdays : [start0.getDay()]);
  const [until, setUntil] = useState(repeat0.until);
  const [location, setLocation] = useState(event?.location ?? "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function onStartDate(v: string) {
    // Flytta slutdatum med om det hamnar före start
    if (endDate < v) setEndDate(v);
    setStartDate(v);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const start = allDay ? combine(startDate, "00:00") : combine(startDate, startTime);
    const end = allDay ? combine(endDate, "00:00") : combine(endDate, endTime);
    if (end < start) return setError("Slutet kan inte vara före starten.");
    setBusy(true);
    const row = {
      title: title.trim(),
      member_id: memberId,
      all_day: allDay,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      rrule: buildRrule({ repeat, weekdays, until }, start),
      location: location.trim() || null,
      notes: notes.trim() || null,
    };
    const sb = createClient();
    const { error } = event
      ? await sb.from("events").update(row).eq("id", event.id)
      : await sb.from("events").insert({ ...row, created_by: me?.id });
    setBusy(false);
    if (error) return setError("Kunde inte spara: " + error.message);
    await onSaved();
    onClose();
  }

  const isWeekly = repeat === "weekly" || repeat === "biweekly";

  return (
    <Sheet title={event ? "Ändra aktivitet" : "Ny aktivitet"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4">
        <input required autoFocus placeholder="Vad händer?" value={title} onChange={(e) => setTitle(e.target.value)} className={input} />

        <div>
          <p className="text-sm font-medium mb-2">Vem gäller det?</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={memberId === null} color={sharedColor} label="Gemensamt" onClick={() => setMemberId(null)} />
            {members.map((m) => (
              <Chip key={m.id} active={memberId === m.id} color={m.color} label={m.name} onClick={() => setMemberId(m.id)} />
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="h-5 w-5" />
          Heldag
        </label>

        <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
          <span className="text-sm text-stone-500 col-span-2 -mb-1">Start</span>
          <input type="date" required value={startDate} onChange={(e) => onStartDate(e.target.value)} className={input} />
          {!allDay && <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className={input} />}
          <span className="text-sm text-stone-500 col-span-2 -mb-1">Slut</span>
          <input type="date" required value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className={input} />
          {!allDay && <input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className={input} />}
        </div>

        <div className="grid gap-2">
          <span className="text-sm font-medium">Upprepa</span>
          <select value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatChoice)} className={input}>
            <option value="none">Upprepas inte</option>
            <option value="daily">Varje dag</option>
            <option value="weekly">Varje vecka</option>
            <option value="biweekly">Varannan vecka</option>
            <option value="monthly">Varje månad</option>
            <option value="yearly">Varje år</option>
          </select>
          {isWeekly && (
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = weekdays.includes(d);
                return (
                  <button type="button" key={d} onClick={() => setWeekdays(on ? weekdays.filter((x) => x !== d) : [...weekdays, d])}
                    className={`flex-1 rounded-lg py-2 text-sm capitalize ${on ? "bg-stone-900 text-white" : "bg-stone-100"}`}>
                    {WEEKDAYS_SHORT[d]}
                  </button>
                );
              })}
            </div>
          )}
          {repeat !== "none" && (
            <label className="text-sm grid gap-1">
              Till och med (lämna tomt för tills vidare)
              <input type="date" value={until} min={startDate} onChange={(e) => setUntil(e.target.value)} className={input} />
            </label>
          )}
        </div>

        <input placeholder="Plats (valfritt)" value={location} onChange={(e) => setLocation(e.target.value)} className={input} />
        <textarea placeholder="Anteckning (valfritt)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={input} />

        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button disabled={busy} className="rounded-xl bg-stone-900 text-white py-3 font-semibold disabled:opacity-60">
          {busy ? "Sparar…" : "Spara"}
        </button>
      </form>
    </Sheet>
  );
}

export function Chip({ active, color, label, onClick }: { active: boolean; color: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white"}`}>
      <MemberDot color={color} size={10} />
      {label}
    </button>
  );
}
