"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { MemberDot } from "@/components/MemberDot";
import { Sheet } from "@/components/Sheet";
import { describeRrule, type Occurrence } from "@/lib/recurrence";
import { addDays, formatDayLong, formatTime, isoDate, sameDay } from "@/lib/dates";

export function whenText(o: Occurrence): string {
  if (o.event.all_day) {
    const last = addDays(o.end, -1);
    return sameDay(o.start, last) ? `${formatDayLong(o.start)}, heldag` : `${formatDayLong(o.start)} – ${formatDayLong(last)}`;
  }
  return sameDay(o.start, o.end)
    ? `${formatDayLong(o.start)}, ${formatTime(o.start)}–${formatTime(o.end)}`
    : `${formatDayLong(o.start)} ${formatTime(o.start)} – ${formatDayLong(o.end)} ${formatTime(o.end)}`;
}

export function EventDetails({ occurrence, onClose, onEdit, onChanged }: {
  occurrence: Occurrence;
  onClose: () => void;
  onEdit: () => void;
  onChanged: () => Promise<void>;
}) {
  const { members, me, sharedColor } = useFamily();
  const [error, setError] = useState<string | null>(null);
  const e = occurrence.event;
  const member = members.find((m) => m.id === e.member_id);
  const creator = members.find((m) => m.id === e.created_by);
  const canDelete = !!me && (me.is_admin || e.created_by === me.id || e.member_id === me.id);

  async function removeAll() {
    if (!confirm(e.rrule ? `Ta bort alla tillfällen av "${e.title}"?` : `Ta bort "${e.title}"?`)) return;
    const { error } = await createClient().from("events").delete().eq("id", e.id);
    if (error) return setError(error.message);
    await onChanged();
    onClose();
  }

  async function removeOne() {
    const exdates = [...(e.exdates ?? []), isoDate(occurrence.start)];
    const { error } = await createClient().from("events").update({ exdates }).eq("id", e.id);
    if (error) return setError(error.message);
    await onChanged();
    onClose();
  }

  return (
    <Sheet title={e.title} onClose={onClose}>
      <div className="grid gap-3">
        <p className="flex items-center gap-2">
          <MemberDot color={member?.color ?? sharedColor} />
          {member?.name ?? "Gemensamt"}
        </p>
        <p>🕒 {whenText(occurrence)}</p>
        {e.rrule && <p>🔁 {describeRrule(e.rrule)}</p>}
        {e.location && <p>📍 {e.location}</p>}
        {e.notes && <p className="whitespace-pre-wrap text-stone-600">{e.notes}</p>}
        {creator && <p className="text-xs text-stone-500">Inlagd av {creator.name}</p>}
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div className="grid gap-2 mt-2">
          <button onClick={onEdit} className="rounded-xl bg-stone-900 text-white py-3 font-semibold">
            Ändra{e.rrule ? " hela serien" : ""}
          </button>
          {canDelete && e.rrule && (
            <button onClick={removeOne} className="rounded-xl border border-stone-300 py-3 font-semibold">
              Ställ in bara detta tillfälle
            </button>
          )}
          {canDelete && (
            <button onClick={removeAll} className="rounded-xl border border-red-200 py-3 font-semibold text-red-600">
              Ta bort{e.rrule ? " hela serien" : ""}
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
