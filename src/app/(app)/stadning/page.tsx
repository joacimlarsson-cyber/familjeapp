"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Card, Page } from "@/components/Page";
import { MemberDot } from "@/components/MemberDot";
import { CleaningSettings } from "@/components/CleaningSettings";
import { useToday } from "@/lib/useToday";
import { useCleaning } from "@/lib/useCleaning";
import { daySchedule, saturdaySchedule } from "@/lib/cleaning";
import { addDays, isoDate, startOfDay, startOfWeek, weekNumber, WEEKDAYS } from "@/lib/dates";
import type { CleaningCheck, CleaningUnit, Member } from "@/lib/types";

export default function CleaningPage() {
  const today = useToday();
  const { members, me } = useFamily();
  const [offset, setOffset] = useState(0);
  const weekStart = today ? addDays(startOfWeek(today), offset * 7) : null;
  const { data, reload } = useCleaning(weekStart);
  const [busy, setBusy] = useState<string | null>(null);

  const days = useMemo(
    () => (data && weekStart ? daySchedule(data.units, data.days, weekStart, data.rotationStart) : []),
    [data, weekStart],
  );
  const saturday = useMemo(
    () => (data && weekStart ? saturdaySchedule(data.units, data.areas, weekStart, data.rotationStart) : []),
    [data, weekStart],
  );

  if (!data || !weekStart || !today) return <Page title="Städning"><p className="text-stone-500">Laddar…</p></Page>;

  const week = isoDate(weekStart);
  const memberById = new Map(members.map((m) => [m.id, m]));
  const myUnit = me ? data.units.find((u) => u.member_ids.includes(me.id)) : undefined;
  const myDay = days.find((d) => d.unit.id === myUnit?.id);
  const myAreas = saturday.filter((s) => s.unit.id === myUnit?.id);
  const saturdayDate = addDays(weekStart, 5);

  const findCheck = (kind: "day" | "saturday", refId: string, unitId: string) =>
    data.checks.find((c) => c.kind === kind && c.ref_id === refId && c.unit_id === unitId);

  const canCheck = (unit: CleaningUnit) => !!me && (me.is_admin || unit.member_ids.includes(me.id));

  async function toggle(kind: "day" | "saturday", refId: string, unit: CleaningUnit) {
    if (!me || !canCheck(unit)) return;
    const key = `${kind}-${refId}-${unit.id}`;
    setBusy(key);
    const sb = createClient();
    const existing = findCheck(kind, refId, unit.id);
    if (existing) await sb.from("cleaning_checks").delete().eq("id", existing.id);
    else await sb.from("cleaning_checks").insert({ week_start: week, kind, ref_id: refId, unit_id: unit.id, done_by: me.id });
    await reload();
    setBusy(null);
  }

  const unitColor = (unit: CleaningUnit) => memberById.get(unit.member_ids[0])?.color ?? "#999";
  const dayDone = (unitId: string) => data.tasks.filter((t) => findCheck("day", t.id, unitId)).length;
  const todayStart = startOfDay(today);

  return (
    <Page title="Städning">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => setOffset(offset - 1)} className="rounded-full bg-white px-3 py-1 shadow-sm" aria-label="Förra veckan">‹</button>
        <div className="text-center">
          <p className="font-semibold">Vecka {weekNumber(weekStart)}</p>
          <p className="text-xs text-stone-500">
            {weekStart.toLocaleDateString("sv-SE", { day: "numeric", month: "short" })} – {addDays(weekStart, 6).toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}
            {offset !== 0 && (
              <button onClick={() => setOffset(0)} className="ml-2 text-blue-600">Denna vecka</button>
            )}
          </p>
        </div>
        <button onClick={() => setOffset(offset + 1)} className="rounded-full bg-white px-3 py-1 shadow-sm" aria-label="Nästa vecka">›</button>
      </div>

      {myUnit && (
        <Card className="mb-4">
          <h2 className="font-semibold mb-3">Min städning{myUnit.member_ids.length > 1 ? ` (${myUnit.name})` : ""}</h2>

          {myDay && (
            <div className="mb-4">
              <p className="text-sm font-medium mb-2">
                📅 Min dag: <span className="capitalize">{WEEKDAYS[myDay.weekday]}</span>{" "}
                {myDay.date.toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}
              </p>
              <ul className="grid gap-2">
                {data.tasks.map((t) => (
                  <CheckRow key={t.id} label={t.name} check={findCheck("day", t.id, myUnit.id)} memberById={memberById}
                    busy={busy === `day-${t.id}-${myUnit.id}`} onToggle={() => toggle("day", t.id, myUnit)} />
                ))}
              </ul>
            </div>
          )}

          <p className="text-sm font-medium mb-2">
            🧽 Lördag {saturdayDate.toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}: gemensam städning
          </p>
          <ul className="grid gap-2">
            {myAreas.map((s) => (
              <CheckRow key={s.area.id} label={s.area.name} check={findCheck("saturday", s.area.id, myUnit.id)} memberById={memberById}
                busy={busy === `saturday-${s.area.id}-${myUnit.id}`} onToggle={() => toggle("saturday", s.area.id, myUnit)} />
            ))}
          </ul>
        </Card>
      )}

      <Card className="mb-4">
        <h2 className="font-semibold mb-3">Hela familjen – vardagar</h2>
        <ul className="divide-y divide-stone-100">
          {days.map((d) => {
            const done = dayDone(d.unit.id);
            const total = data.tasks.length;
            const complete = total > 0 && done === total;
            const late = !complete && d.date < todayStart;
            return (
              <li key={d.weekday} className="flex items-center gap-3 py-2">
                <span className="w-16 text-sm capitalize text-stone-500">{WEEKDAYS[d.weekday].slice(0, 3)} {d.date.getDate()}/{d.date.getMonth() + 1}</span>
                <MemberDot color={unitColor(d.unit)} />
                <span className="flex-1">{d.unit.name}</span>
                <StatusBadge complete={complete} late={late} text={`${done}/${total}`} />
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="mb-4">
        <h2 className="font-semibold mb-3">Hela familjen – lördag</h2>
        <ul className="divide-y divide-stone-100">
          {saturday.map((s) => {
            const check = findCheck("saturday", s.area.id, s.unit.id);
            const late = !check && saturdayDate < todayStart;
            return (
              <li key={s.area.id} className="flex items-center gap-3 py-2">
                <MemberDot color={unitColor(s.unit)} />
                <div className="flex-1">
                  <p>{s.area.name}</p>
                  <p className="text-xs text-stone-500">{s.unit.name}</p>
                </div>
                {me?.is_admin && s.unit.id !== myUnit?.id ? (
                  <button onClick={() => toggle("saturday", s.area.id, s.unit)} disabled={busy !== null}>
                    <StatusBadge complete={!!check} late={late} text={check ? "Klar" : "Ej klar"} />
                  </button>
                ) : (
                  <StatusBadge complete={!!check} late={late} text={check ? "Klar" : "Ej klar"} />
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {me?.is_admin && <CleaningSettings data={data} onChange={reload} />}
    </Page>
  );
}

function StatusBadge({ complete, late, text }: { complete: boolean; late: boolean; text: string }) {
  const cls = complete ? "bg-green-100 text-green-800" : late ? "bg-red-100 text-red-700" : "bg-stone-100 text-stone-600";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{complete ? "✓ " : ""}{text}</span>;
}

function CheckRow({ label, check, memberById, busy, onToggle }: {
  label: string;
  check: CleaningCheck | undefined;
  memberById: Map<string, Member>;
  busy: boolean;
  onToggle: () => void;
}) {
  const by = check ? memberById.get(check.done_by) : undefined;
  return (
    <li>
      <button onClick={onToggle} disabled={busy}
        className={`w-full flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${check ? "border-green-300 bg-green-50" : "border-stone-200 bg-white"}`}>
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${check ? "border-green-600 bg-green-600 text-white" : "border-stone-300"}`}>
          {check ? "✓" : ""}
        </span>
        <span className="flex-1">
          <span className={check ? "line-through text-stone-500" : ""}>{label}</span>
          {check && (
            <span className="block text-xs text-green-700">
              Klart av {by?.name ?? "?"} {new Date(check.done_at).toLocaleString("sv-SE", { weekday: "short", hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
