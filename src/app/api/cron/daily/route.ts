import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendPush } from "@/lib/push";
import { daySchedule, saturdaySchedule } from "@/lib/cleaning";
import { isoDate, startOfWeek, WEEKDAYS } from "@/lib/dates";
import type { CleaningArea, CleaningUnit, Meal, MealDefault } from "@/lib/types";

/** Dagens datum i Sverige, som ett "lokalt" datum på servern. */
function stockholmToday(): Date {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date()).split("-").map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

/**
 * Körs varje morgon av Vercel Cron (se vercel.json).
 * Påminner om städdag, lördagsområde, matansvar och inköpslistor som ska handlas idag.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Nekad" }, { status: 401 });
  }

  const sb = createServiceClient();
  const today = stockholmToday();
  const weekStart = startOfWeek(today);
  const dow = today.getDay();

  const [units, areas, settings, meal, defaults, lists] = await Promise.all([
    sb.from("cleaning_units").select("*").order("sort_order"),
    sb.from("cleaning_areas").select("*").order("sort_order"),
    sb.from("settings").select("key,value").in("key", ["cleaning_days", "cleaning_rotation_start"]),
    sb.from("meals").select("*").eq("date", isoDate(today)).maybeSingle(),
    sb.from("meal_defaults").select("*"),
    sb.from("shopping_lists").select("*").eq("done", false).eq("due_date", isoDate(today)),
  ]);
  const s = Object.fromEntries((settings.data ?? []).map((r) => [r.key, r.value]));
  const days = String(s.cleaning_days ?? "1,2,3,4,5,0").split(",").map(Number);
  const rotationStart = s.cleaning_rotation_start ?? "2026-12-21";
  const unitList = (units.data ?? []) as CleaningUnit[];
  const daySlots = daySchedule(unitList, days, weekStart, rotationStart);
  const satSlots = saturdaySchedule(unitList, (areas.data ?? []) as CleaningArea[], weekStart, rotationStart);
  let sent = 0;

  if (dow === 1) {
    // Måndag: veckans lista till alla
    for (const unit of unitList) {
      const d = daySlots.find((x) => x.unit.id === unit.id);
      const a = satSlots.filter((x) => x.unit.id === unit.id).map((x) => x.area.name).join(", ");
      sent += await sendPush(unit.member_ids, {
        title: "🧹 Veckans städning",
        body: `Din dag: ${d ? WEEKDAYS[d.weekday] : "–"}. Lördag: ${a || "–"}.`,
        url: "/stadning", tag: "stadning-vecka",
      });
    }
  }
  const todaySlot = daySlots.find((x) => x.weekday === dow);
  if (todaySlot) {
    sent += await sendPush(todaySlot.unit.member_ids, {
      title: "🧹 Idag är det din städdag", body: "Bocka av i appen när du är klar.", url: "/stadning", tag: "stadning-dag",
    });
  }
  if (dow === 6) {
    for (const unit of unitList) {
      const a = satSlots.filter((x) => x.unit.id === unit.id).map((x) => x.area.name).join(", ");
      if (a) sent += await sendPush(unit.member_ids, { title: "🧽 Lördagsstädning", body: `Ditt område idag: ${a}`, url: "/stadning", tag: "stadning-lordag" });
    }
  }

  const m = meal.data as Meal | null;
  const cook = m ? m.cook_id : ((defaults.data ?? []) as MealDefault[]).find((x) => x.weekday === dow)?.member_id;
  if (cook) {
    sent += await sendPush([cook], {
      title: "🍝 Du lagar middag ikväll", body: m?.dish ? `På menyn: ${m.dish}` : "Bestäm gärna vad det blir i appen.", url: "/mat", tag: "mat",
    });
  }

  for (const l of lists.data ?? []) {
    if (l.responsible_id) sent += await sendPush([l.responsible_id], { title: "🛒 Handla idag", body: `"${l.name}" ska handlas idag.`, url: "/inkop" });
  }

  return NextResponse.json({ ok: true, sent });
}
