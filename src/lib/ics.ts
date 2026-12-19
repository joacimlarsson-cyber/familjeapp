import type { CalendarEvent, Member } from "./types";

const TZ = "Europe/Stockholm";

const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  "TZID:Europe/Stockholm",
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

/** Lokala datum/tid-delar i Sverige, oberoende av serverns tidszon. */
function stockholmParts(d: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute"), s: get("second") };
}

const localDateTime = (d: Date) => {
  const p = stockholmParts(d);
  return `${p.y}${p.m}${p.d}T${p.h}${p.min}${p.s}`;
};
const localDate = (d: Date) => {
  const p = stockholmParts(d);
  return `${p.y}${p.m}${p.d}`;
};
const nextDay = (yyyymmdd: string) => {
  const dt = new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8) + 1));
  return dt.toISOString().slice(0, 10).replaceAll("-", "");
};
const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function escapeText(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Viker rader längre än 75 byte enligt RFC 5545. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function buildIcs(events: CalendarEvent[], members: Member[], calendarName = "Familjen Larsson"): string {
  const byId = new Map(members.map((m) => [m.id, m]));
  const now = utcStamp(new Date());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Familjen Larsson//Familjeappen//SV",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    `X-WR-TIMEZONE:${TZ}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    ...VTIMEZONE,
  ];
  for (const e of events) {
    const start = new Date(e.starts_at);
    const end = new Date(e.ends_at);
    const who = e.member_id ? byId.get(e.member_id)?.name : undefined;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${e.source_uid ?? e.id + "@familjen-larsson"}`);
    lines.push(`DTSTAMP:${now}`);
    if (e.all_day) {
      lines.push(`DTSTART;VALUE=DATE:${localDate(start)}`);
      lines.push(`DTEND;VALUE=DATE:${nextDay(localDate(end))}`);
    } else {
      lines.push(`DTSTART;TZID=${TZ}:${localDateTime(start)}`);
      lines.push(`DTEND;TZID=${TZ}:${localDateTime(end)}`);
    }
    if (e.rrule) lines.push(`RRULE:${e.rrule}`);
    for (const ex of e.exdates ?? []) {
      const ymd = ex.replaceAll("-", "");
      if (e.all_day) lines.push(`EXDATE;VALUE=DATE:${ymd}`);
      else lines.push(`EXDATE;TZID=${TZ}:${ymd}T${localDateTime(start).slice(9)}`);
    }
    lines.push(`SUMMARY:${escapeText(who ? `${e.title} (${who})` : e.title)}`);
    if (e.location) lines.push(`LOCATION:${escapeText(e.location)}`);
    if (e.notes) lines.push(`DESCRIPTION:${escapeText(e.notes)}`);
    if (who) lines.push(`CATEGORIES:${escapeText(who)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
