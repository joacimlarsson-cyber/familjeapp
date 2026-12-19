import { RRule, Weekday } from "rrule";
import { addDays, isoDate } from "./dates";
import type { CalendarEvent } from "./types";

export type Occurrence = { event: CalendarEvent; start: Date; end: Date; key: string };

// rrule räknar i UTC. Vi låtsas att lokal tid är UTC ("flytande tid") så att
// en aktivitet kl 17 stannar kl 17 även när sommartiden ändras.
const toFloating = (d: Date) =>
  new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()));
const fromFloating = (d: Date) =>
  new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());

/** Slutet av ett tillfälle. Heldag lagras med sista dagen inklusive, så vi lägger på ett dygn. */
function occurrenceEnd(event: CalendarEvent, start: Date): Date {
  const duration = new Date(event.ends_at).getTime() - new Date(event.starts_at).getTime();
  const end = new Date(start.getTime() + duration);
  return event.all_day ? addDays(end, 1) : end;
}

/** Alla tillfällen som överlappar [from, to). */
export function expandEvents(events: CalendarEvent[], from: Date, to: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (const event of events) {
    const start = new Date(event.starts_at);
    if (!event.rrule) {
      const end = occurrenceEnd(event, start);
      if (start < to && end > from) out.push({ event, start, end, key: event.id });
      continue;
    }
    let rule: RRule;
    try {
      rule = new RRule({ ...RRule.parseString(event.rrule), dtstart: toFloating(start) });
    } catch {
      continue; // trasig regel – hoppa över hellre än att krascha
    }
    const span = occurrenceEnd(event, start).getTime() - start.getTime();
    const exdates = new Set(event.exdates ?? []);
    const hits = rule.between(toFloating(new Date(from.getTime() - span)), toFloating(to), true);
    for (const hit of hits) {
      const s = fromFloating(hit);
      if (exdates.has(isoDate(s))) continue;
      const e = new Date(s.getTime() + span);
      if (s < to && e > from) out.push({ event, start: s, end: e, key: `${event.id}:${isoDate(s)}` });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || Number(b.event.all_day) - Number(a.event.all_day));
}

export type RepeatChoice = "none" | "daily" | "weekly" | "biweekly" | "monthly" | "yearly";
export type RepeatForm = { repeat: RepeatChoice; weekdays: number[]; until: string };

const RRULE_DAYS = [RRule.SU, RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA];

/** Bygger en RRULE-sträng från formulärets val. weekdays: 0 = söndag. */
export function buildRrule(form: RepeatForm, start: Date): string | null {
  if (form.repeat === "none") return null;
  const parts: string[] = [];
  const freq = { daily: "DAILY", weekly: "WEEKLY", biweekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" }[form.repeat];
  parts.push(`FREQ=${freq}`);
  if (form.repeat === "biweekly") parts.push("INTERVAL=2");
  if (form.repeat === "weekly" || form.repeat === "biweekly") {
    const days = form.weekdays.length ? form.weekdays : [start.getDay()];
    parts.push("BYDAY=" + [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => RRULE_DAYS[d].toString()).join(","));
  }
  if (form.until) parts.push(`UNTIL=${form.until.replaceAll("-", "")}T235959Z`);
  return parts.join(";");
}

/** Tolkar en sparad RRULE tillbaka till formulärets val. */
export function parseRrule(rrule: string | null): RepeatForm {
  if (!rrule) return { repeat: "none", weekdays: [], until: "" };
  try {
    const o = RRule.parseString(rrule);
    const interval = o.interval ?? 1;
    const byweekday = (Array.isArray(o.byweekday) ? o.byweekday : o.byweekday != null ? [o.byweekday] : []) as (Weekday | number)[];
    const weekdays = byweekday.map((w) => {
      const n = typeof w === "number" ? w : w.weekday; // rrule: 0 = måndag
      return (n + 1) % 7;
    });
    const until = o.until ? isoDate(new Date(o.until.getUTCFullYear(), o.until.getUTCMonth(), o.until.getUTCDate())) : "";
    const repeat: RepeatChoice =
      o.freq === RRule.DAILY ? "daily"
      : o.freq === RRule.WEEKLY ? (interval === 2 ? "biweekly" : "weekly")
      : o.freq === RRule.MONTHLY ? "monthly"
      : o.freq === RRule.YEARLY ? "yearly"
      : "weekly";
    return { repeat, weekdays, until };
  } catch {
    return { repeat: "none", weekdays: [], until: "" };
  }
}

/** Kort beskrivning på svenska, t.ex. "Varje vecka (mån, ons)". */
export function describeRrule(rrule: string | null): string {
  if (!rrule) return "";
  const f = parseRrule(rrule);
  const short = ["sön", "mån", "tis", "ons", "tor", "fre", "lör"];
  const days = f.weekdays.length ? ` (${f.weekdays.map((d) => short[d]).join(", ")})` : "";
  const base = {
    none: "", daily: "Varje dag", weekly: `Varje vecka${days}`, biweekly: `Varannan vecka${days}`,
    monthly: "Varje månad", yearly: "Varje år",
  }[f.repeat];
  return f.until ? `${base} till ${f.until}` : base;
}
