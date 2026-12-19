import * as webpush from "web-push";
import { createServiceClient } from "@/lib/supabase/server";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;
function configure(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false; // notiser är inte uppsatta – hoppa över tyst
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:familjen@example.com", pub, priv);
  configured = true;
  return true;
}

/** Skickar en notis till alla enheter som de angivna familjemedlemmarna har slagit på notiser på. */
export async function sendPush(memberIds: string[], payload: PushPayload): Promise<number> {
  if (memberIds.length === 0 || !configure()) return 0;
  const sb = createServiceClient();
  const { data: subs } = await sb.from("push_subscriptions").select("*").in("member_id", memberIds);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12 },
        );
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        // Prenumerationen finns inte längre (appen borttagen e.d.)
        if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("id", s.id);
      }
    }),
  );
  return sent;
}
