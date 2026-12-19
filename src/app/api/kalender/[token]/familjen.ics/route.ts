import { createServiceClient } from "@/lib/supabase/server";
import { buildIcs } from "@/lib/ics";
import type { CalendarEvent, Member } from "@/lib/types";

/**
 * Kalenderflöde för Outlook/iPhone: https://<app>/api/kalender/<nyckel>/familjen.ics
 * Valfritt ?person=<medlems-id> för bara en person (plus gemensamt).
 * Lägg till ?download=1 för att ladda ner som fil.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/kalender/[token]/familjen.ics">) {
  const { token } = await ctx.params;
  const sb = createServiceClient();

  const { data: setting } = await sb.from("settings").select("value").eq("key", "calendar_token").single();
  if (!setting || setting.value !== token) return new Response("Hittades inte", { status: 404 });

  const url = new URL(request.url);
  const person = url.searchParams.get("person");

  const [{ data: events }, { data: members }] = await Promise.all([
    sb.from("events").select("*").order("starts_at"),
    sb.from("members").select("*").order("sort_order"),
  ]);
  let list = (events ?? []) as CalendarEvent[];
  const memberList = (members ?? []) as Member[];
  let name = "Familjen Larsson";
  if (person) {
    list = list.filter((e) => e.member_id === person || e.member_id === null);
    const m = memberList.find((x) => x.id === person);
    if (m) name = `Familjen Larsson – ${m.name}`;
  }

  const headers: Record<string, string> = {
    "Content-Type": "text/calendar; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (url.searchParams.get("download")) headers["Content-Disposition"] = 'attachment; filename="familjen-larsson.ics"';
  return new Response(buildIcs(list, memberList, name), { headers });
}
