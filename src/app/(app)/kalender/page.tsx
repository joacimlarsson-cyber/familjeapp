"use client";

import { useMemo, useState } from "react";
import { useFamily } from "@/components/FamilyProvider";
import { Chip, EventForm } from "@/components/EventForm";
import { EventDetails } from "@/components/EventDetails";
import { OutlookPanel } from "@/components/OutlookPanel";
import { Page } from "@/components/Page";
import { useToday } from "@/lib/useToday";
import { useEvents } from "@/lib/useEvents";
import { SHARED, useCalendarFilter } from "@/lib/useFilter";
import { expandEvents, type Occurrence } from "@/lib/recurrence";
import { addDays, formatDayLong, formatTime, sameDay, startOfDay, startOfMonth, startOfWeek, weekNumber, WEEKDAYS_SHORT } from "@/lib/dates";

type View = "week" | "month";

export default function CalendarPage() {
  const today = useToday();
  const { members, sharedColor } = useFamily();
  const { events, reload } = useEvents();
  const filter = useCalendarFilter();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [details, setDetails] = useState<Occurrence | null>(null);
  const [editing, setEditing] = useState<{ event?: Occurrence["event"]; date: Date } | null>(null);
  const [outlook, setOutlook] = useState(false);

  const base = anchor ?? today;
  const range = useMemo(() => {
    if (!base) return null;
    if (view === "week") {
      const from = startOfWeek(base);
      return { from, to: addDays(from, 7) };
    }
    const from = startOfWeek(startOfMonth(base));
    const lastOfMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    return { from, to: addDays(startOfWeek(lastOfMonth), 7) };
  }, [base, view]);

  const occurrences = useMemo(() => {
    if (!events || !range) return [];
    return expandEvents(events, range.from, range.to).filter((o) => filter.matches(o.event.member_id));
  }, [events, range, filter]);

  if (!today || !range || !base) return <Page title="Kalender"><p className="text-stone-500">Laddar…</p></Page>;

  const colorOf = (memberId: string | null) => members.find((m) => m.id === memberId)?.color ?? sharedColor;
  const nameOf = (memberId: string | null) => members.find((m) => m.id === memberId)?.name ?? "Gemensamt";
  const onDay = (day: Date) => occurrences.filter((o) => o.start < addDays(day, 1) && o.end > day);

  function move(step: number) {
    const b = base!;
    setAnchor(view === "week" ? addDays(b, step * 7) : new Date(b.getFullYear(), b.getMonth() + step, 1));
    setSelectedDay(null);
  }

  const title =
    view === "week"
      ? `Vecka ${weekNumber(range.from)}`
      : base.toLocaleDateString("sv-SE", { month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase());

  const days = Array.from({ length: Math.round((range.to.getTime() - range.from.getTime()) / 86400000) }, (_, i) => addDays(range.from, i));

  return (
    <Page title="Kalender">
      <div className="flex items-center gap-2 mb-3">
        <div className="flex rounded-full bg-white p-1 shadow-sm">
          {(["week", "month"] as View[]).map((v) => (
            <button key={v} onClick={() => setView(v)} className={`rounded-full px-3 py-1 text-sm ${view === v ? "bg-stone-900 text-white" : ""}`}>
              {v === "week" ? "Vecka" : "Månad"}
            </button>
          ))}
        </div>
        <button onClick={() => { setAnchor(null); setSelectedDay(null); }} className="rounded-full bg-white px-3 py-1 text-sm shadow-sm">Idag</button>
        <button onClick={() => setOutlook(true)} className="ml-auto rounded-full bg-white px-3 py-1 text-sm shadow-sm">Outlook</button>
      </div>

      <div className="-mx-4 px-4 mb-3 flex gap-2 overflow-x-auto pb-1">
        <Chip active={filter.selected.size === 0} color="conic-gradient(red,orange,green,blue,purple,red)" label="Alla" onClick={filter.clear} />
        {members.map((m) => (
          <Chip key={m.id} active={filter.selected.has(m.id)} color={m.color} label={m.name} onClick={() => filter.toggle(m.id)} />
        ))}
        <Chip active={filter.selected.has(SHARED)} color={sharedColor} label="Gemensamt" onClick={() => filter.toggle(SHARED)} />
      </div>

      <div className="flex items-center justify-between mb-3">
        <button onClick={() => move(-1)} className="rounded-full bg-white px-3 py-1 shadow-sm" aria-label="Föregående">‹</button>
        <p className="font-semibold">{title}</p>
        <button onClick={() => move(1)} className="rounded-full bg-white px-3 py-1 shadow-sm" aria-label="Nästa">›</button>
      </div>

      {events === null && <p className="text-stone-500">Laddar…</p>}

      {events && view === "week" && (
        <div className="grid gap-2">
          {days.map((day) => (
            <DayBlock key={day.toISOString()} day={day} today={today} items={onDay(day)} colorOf={colorOf} nameOf={nameOf}
              onOpen={setDetails} onAdd={() => setEditing({ date: day })} />
          ))}
        </div>
      )}

      {events && view === "month" && (
        <>
          <div className="grid grid-cols-7 gap-px rounded-2xl overflow-hidden bg-stone-200 shadow-sm">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <div key={d} className="bg-stone-50 py-1 text-center text-xs capitalize text-stone-500">{WEEKDAYS_SHORT[d]}</div>
            ))}
            {days.map((day) => {
              const items = onDay(day);
              const inMonth = day.getMonth() === base.getMonth();
              const isToday = sameDay(day, today);
              const isSelected = selectedDay && sameDay(day, selectedDay);
              return (
                <button key={day.toISOString()} onClick={() => setSelectedDay(day)}
                  className={`min-h-16 bg-white p-1 text-left flex flex-col items-start justify-start ${inMonth ? "" : "opacity-40"} ${isSelected ? "ring-2 ring-inset ring-stone-900" : ""}`}>
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${isToday ? "bg-red-500 text-white font-bold" : ""}`}>
                    {day.getDate()}
                  </span>
                  <div className="grid gap-0.5 mt-0.5">
                    {items.slice(0, 3).map((o) => (
                      <span key={o.key} className="truncate rounded px-1 text-[10px] leading-4 text-white" style={{ backgroundColor: colorOf(o.event.member_id) }}>
                        {o.event.title}
                      </span>
                    ))}
                    {items.length > 3 && <span className="text-[10px] text-stone-500">+{items.length - 3}</span>}
                  </div>
                </button>
              );
            })}
          </div>
          {selectedDay && (
            <div className="mt-3">
              <DayBlock day={selectedDay} today={today} items={onDay(selectedDay)} colorOf={colorOf} nameOf={nameOf}
                onOpen={setDetails} onAdd={() => setEditing({ date: selectedDay })} />
            </div>
          )}
        </>
      )}

      <button onClick={() => setEditing({ date: selectedDay ?? (anchor ? base : today) })}
        className="fixed bottom-24 right-5 h-14 w-14 rounded-full bg-stone-900 text-3xl text-white shadow-lg" aria-label="Ny aktivitet">
        +
      </button>

      {details && (
        <EventDetails occurrence={details} onClose={() => setDetails(null)} onChanged={reload}
          onEdit={() => { setEditing({ event: details.event, date: details.start }); setDetails(null); }} />
      )}
      {editing && <EventForm event={editing.event} defaultDate={editing.date} onClose={() => setEditing(null)} onSaved={reload} />}
      {outlook && <OutlookPanel onClose={() => setOutlook(false)} onImported={reload} />}
    </Page>
  );
}

function DayBlock({ day, today, items, colorOf, nameOf, onOpen, onAdd }: {
  day: Date;
  today: Date;
  items: Occurrence[];
  colorOf: (id: string | null) => string;
  nameOf: (id: string | null) => string;
  onOpen: (o: Occurrence) => void;
  onAdd: () => void;
}) {
  const isToday = sameDay(day, today);
  const past = day < startOfDay(today);
  return (
    <section className={`rounded-2xl bg-white p-3 shadow-sm ${past ? "opacity-60" : ""} ${isToday ? "ring-2 ring-red-400" : ""}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{isToday ? "Idag – " : ""}{formatDayLong(day)}</h3>
        <button onClick={onAdd} className="text-stone-400 text-xl leading-none px-1" aria-label="Lägg till denna dag">+</button>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-stone-400 mt-1">Inget inlagt</p>
      ) : (
        <ul className="mt-2 grid gap-1.5">
          {items.map((o) => (
            <li key={o.key}>
              <button onClick={() => onOpen(o)} className="w-full flex items-stretch gap-2 text-left">
                <span className="w-1 rounded-full" style={{ backgroundColor: colorOf(o.event.member_id) }} />
                <span className="w-12 shrink-0 text-xs text-stone-500 pt-0.5">{o.event.all_day ? "Heldag" : formatTime(o.start)}</span>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{o.event.rrule ? "🔁 " : ""}{o.event.title}</span>
                  <span className="block text-xs text-stone-500">{nameOf(o.event.member_id)}{o.event.location ? ` · ${o.event.location}` : ""}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
