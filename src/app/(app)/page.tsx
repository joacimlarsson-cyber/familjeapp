"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useFamily } from "@/components/FamilyProvider";
import { Card, Page } from "@/components/Page";
import { MemberDot } from "@/components/MemberDot";
import { useToday } from "@/lib/useToday";
import { useCleaning } from "@/lib/useCleaning";
import { useEvents } from "@/lib/useEvents";
import { useMeals } from "@/lib/useMeals";
import { daySchedule, saturdaySchedule } from "@/lib/cleaning";
import { expandEvents } from "@/lib/recurrence";
import { addDays, formatTime, isoDate, sameDay, startOfDay, startOfWeek, WEEKDAYS } from "@/lib/dates";

function greeting(now: Date | null) {
  if (!now) return "Hej";
  const h = now.getHours();
  if (h < 10) return "God morgon";
  if (h < 18) return "Hej";
  return "God kväll";
}

export default function HomePage() {
  const { me, members, sharedColor, loading } = useFamily();
  const now = useToday();
  const weekStart = now ? startOfWeek(now) : null;
  const { data } = useCleaning(weekStart);
  const { events } = useEvents();
  const { meals, defaults } = useMeals(weekStart ? isoDate(weekStart) : null);

  const upcoming = useMemo(() => {
    if (!events || !now) return [];
    return expandEvents(events, startOfDay(now), addDays(startOfDay(now), 7))
      .filter((o) => o.event.member_id === null || o.event.member_id === me?.id)
      .slice(0, 6);
  }, [events, now, me]);

  const cleaning = useMemo(() => {
    if (!data || !weekStart || !me) return null;
    const unit = data.units.find((u) => u.member_ids.includes(me.id));
    if (!unit) return null;
    const day = daySchedule(data.units, data.days, weekStart, data.rotationStart).find((d) => d.unit.id === unit.id);
    const areas = saturdaySchedule(data.units, data.areas, weekStart, data.rotationStart).filter((s) => s.unit.id === unit.id);
    const has = (kind: string, ref: string) => data.checks.some((c) => c.kind === kind && c.ref_id === ref && c.unit_id === unit.id);
    const total = data.tasks.length + areas.length;
    const done = data.tasks.filter((t) => has("day", t.id)).length + areas.filter((a) => has("saturday", a.area.id)).length;
    return { day, areas, total, done };
  }, [data, weekStart, me]);

  const cookOn = (d: Date) => {
    const meal = meals.find((m) => m.date === isoDate(d));
    return { cook: meal ? meal.cook_id : (defaults.find((x) => x.weekday === d.getDay())?.member_id ?? null), dish: meal?.dish };
  };
  const tonight = now ? cookOn(now) : null;
  const myCookDays = now && weekStart && me
    ? Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).filter((d) => d >= startOfDay(now) && cookOn(d).cook === me.id)
    : [];

  const today = now?.toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" });
  const colorOf = (id: string | null) => members.find((m) => m.id === id)?.color ?? sharedColor;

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
              {cleaning && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cleaning.done === cleaning.total ? "bg-green-100 text-green-800" : "bg-stone-100"}`}>
                  {cleaning.done}/{cleaning.total}
                </span>
              )}
            </div>
            {cleaning ? (
              <ul className="text-sm text-stone-600 mt-2 grid gap-1">
                {cleaning.day && (
                  <li>
                    Min dag: <b className="capitalize">{WEEKDAYS[cleaning.day.weekday]}</b>
                    {now && sameDay(cleaning.day.date, now) ? " (idag!)" : ""}
                  </li>
                )}
                <li>Lördag: <b>{cleaning.areas.map((a) => a.area.name).join(", ") || "–"}</b></li>
              </ul>
            ) : (
              <p className="text-sm text-stone-500 mt-1">Laddar…</p>
            )}
          </Card>
        </Link>

        <Link href="/kalender">
          <Card>
            <h2 className="font-semibold">📅 Mina närmaste 7 dagar</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-stone-500 mt-1">Inget inlagt för dig eller familjen.</p>
            ) : (
              <ul className="mt-2 grid gap-1.5">
                {upcoming.map((o) => (
                  <li key={o.key} className="flex items-center gap-2 text-sm">
                    <MemberDot color={colorOf(o.event.member_id)} size={10} />
                    <span className="w-20 shrink-0 text-stone-500 capitalize">
                      {now && sameDay(o.start, now) ? "Idag" : o.start.toLocaleDateString("sv-SE", { weekday: "short", day: "numeric" })}
                      {!o.event.all_day && ` ${formatTime(o.start)}`}
                    </span>
                    <span className="truncate">{o.event.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Link>

        <Link href="/mat">
          <Card>
            <h2 className="font-semibold">🍝 Middag</h2>
            <ul className="text-sm text-stone-600 mt-2 grid gap-1">
              <li>
                Ikväll: <b>{members.find((m) => m.id === tonight?.cook)?.name ?? "ingen ansvarig"}</b> lagar
                {tonight?.dish ? ` ${tonight.dish}` : ""}
              </li>
              {myCookDays.length > 0 && (
                <li>Du lagar: <b>{myCookDays.map((d) => WEEKDAYS[d.getDay()]).join(", ")}</b></li>
              )}
            </ul>
          </Card>
        </Link>
      </div>
    </Page>
  );
}
