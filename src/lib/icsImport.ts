import ICAL from "ical.js";
import { isoDate } from "./dates";

export type ImportedEvent = {
  source_uid: string;
  title: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  rrule: string | null;
  exdates: string[];
  location: string | null;
  notes: string | null;
};

/** Läser en .ics-fil (t.ex. exporterad från Outlook) till händelser. */
export function parseIcs(text: string): ImportedEvent[] {
  const root = new ICAL.Component(ICAL.parse(text));
  for (const tz of root.getAllSubcomponents("vtimezone")) {
    try {
      ICAL.TimezoneService.register(tz);
    } catch {
      /* okänd tidszon – tolkas som lokal tid */
    }
  }

  const result = new Map<string, ImportedEvent>();
  const overrides: { uid: string; date: string }[] = [];

  for (const vevent of root.getAllSubcomponents("vevent")) {
    const ev = new ICAL.Event(vevent);
    if (!ev.startDate) continue;
    const allDay = ev.startDate.isDate;
    const start = ev.startDate.toJSDate();
    let end = ev.endDate ? ev.endDate.toJSDate() : start;
    if (allDay) {
      // .ics anger dagen EFTER sista dagen; vi sparar sista dagen.
      end = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
      if (end < start) end = start;
    }

    const rruleProp = vevent.getFirstPropertyValue("rrule");
    const exdates = vevent
      .getAllProperties("exdate")
      .flatMap((p) => p.getValues())
      .map((v) => isoDate((v as ICAL.Time).toJSDate()));

    let uid = ev.uid || `${ev.summary}-${start.toISOString()}`;
    if (ev.recurrenceId) {
      overrides.push({ uid, date: isoDate(ev.recurrenceId.toJSDate()) });
      uid = `${uid}#${ev.recurrenceId.toString()}`;
    }

    result.set(uid, {
      source_uid: uid,
      title: ev.summary || "(utan titel)",
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      all_day: allDay,
      rrule: rruleProp ? String(rruleProp.toString()) : null,
      exdates,
      location: ev.location || null,
      notes: ev.description || null,
    });
  }

  // Ändrade tillfällen i en serie: dölj originaltillfället i serien.
  for (const o of overrides) {
    const master = result.get(o.uid);
    if (master && !master.exdates.includes(o.date)) master.exdates.push(o.date);
  }
  return [...result.values()];
}
