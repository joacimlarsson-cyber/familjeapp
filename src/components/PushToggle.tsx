"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";

type State = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushToggle() {
  const { me } = useFamily();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches
        || (navigator as unknown as { standalone?: boolean }).standalone === true;
      const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !key) {
        return setState(isIos && !standalone ? "needs-install" : "unsupported");
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })();
  }, [key]);

  async function enable() {
    if (!me || !key) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
      const json = sub.toJSON();
      await createClient().from("push_subscriptions").upsert(
        { member_id: me.id, endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth },
        { onConflict: "endpoint" },
      );
      setState("on");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await createClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
    setBusy(false);
  }

  const text: Record<State, string> = {
    loading: "Kontrollerar…",
    unsupported: "Notiser fungerar inte i den här webbläsaren.",
    "needs-install": "Lägg först appen på hemskärmen (Dela → Lägg till på hemskärmen) och öppna den därifrån. Då kan du slå på notiser.",
    denied: "Notiser är blockerade. Slå på dem i iPhonens Inställningar → Notiser → Larssons.",
    off: "Få notiser om chatt, din städdag, när du lagar mat och nya skulder.",
    on: "Notiser är på för den här telefonen.",
  };

  return (
    <div className="grid gap-2">
      <p className="text-sm text-stone-600">{text[state]}</p>
      {state === "off" && (
        <button onClick={enable} disabled={busy} className="rounded-xl bg-stone-900 text-white py-3 font-semibold disabled:opacity-60">
          🔔 Slå på notiser
        </button>
      )}
      {state === "on" && (
        <button onClick={disable} disabled={busy} className="rounded-xl border border-stone-300 bg-white py-3 font-semibold">
          Stäng av notiser
        </button>
      )}
    </div>
  );
}
