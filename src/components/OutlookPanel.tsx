"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Chip } from "@/components/EventForm";
import { Sheet } from "@/components/Sheet";
import { parseIcs, type ImportedEvent } from "@/lib/icsImport";

export function OutlookPanel({ onClose, onImported }: { onClose: () => void; onImported: () => Promise<void> }) {
  const { members, me, sharedColor } = useFamily();
  const [token, setToken] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ImportedEvent[] | null>(null);
  const [importFor, setImportFor] = useState<string | null>(me?.id ?? null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- adressen finns bara i webbläsaren
    setOrigin(window.location.origin);
    createClient().from("settings").select("value").eq("key", "calendar_token").single()
      .then(({ data }) => setToken(data?.value ?? null));
  }, []);

  const feed = token ? `${origin}/api/kalender/${token}/familjen.ics` : "";
  const myFeed = feed && me ? `${feed}?person=${me.id}` : "";

  async function copy(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  }

  async function onFile(file: File | undefined) {
    setMsg(null);
    setParsed(null);
    if (!file) return;
    try {
      const events = parseIcs(await file.text());
      if (events.length === 0) setMsg("Hittade inga aktiviteter i filen.");
      setParsed(events);
    } catch {
      setMsg("Kunde inte läsa filen. Är det en .ics-fil?");
    }
  }

  async function doImport() {
    if (!parsed || !me) return;
    setBusy(true);
    const rows = parsed.map((e) => ({ ...e, member_id: importFor, created_by: me.id }));
    const { error } = await createClient().from("events").upsert(rows, { onConflict: "source_uid" });
    setBusy(false);
    if (error) return setMsg("Importen misslyckades: " + error.message);
    setMsg(`Klart! ${rows.length} aktiviteter importerades. Importerar du samma fil igen uppdateras de i stället för att dubbleras.`);
    setParsed(null);
    await onImported();
  }

  return (
    <Sheet title="Outlook och iPhone" onClose={onClose}>
      <div className="grid gap-5 text-sm">
        <section className="grid gap-2">
          <h3 className="font-semibold text-base">Visa familjekalendern i Outlook</h3>
          <p>Prenumerera på länken. Outlook hämtar ändringar automatiskt (oftast inom några timmar).</p>
          <ol className="list-decimal pl-5 text-stone-600 grid gap-1">
            <li><b>Outlook på webben/nya Outlook:</b> Kalender → Lägg till kalender → Prenumerera från webben → klistra in länken.</li>
            <li><b>Klassiska Outlook:</b> Kalender → Lägg till kalender → Från Internet → klistra in länken.</li>
            <li><b>iPhone:</b> Inställningar → Kalender → Konton → Lägg till konto → Annat → Lägg till prenumererad kalender.</li>
          </ol>
          <button disabled={!feed} onClick={() => copy(feed, "all")} className="rounded-xl bg-stone-900 text-white py-3 font-semibold disabled:opacity-50">
            {copied === "all" ? "Kopierad ✓" : "Kopiera länk – hela familjen"}
          </button>
          {myFeed && (
            <button onClick={() => copy(myFeed, "me")} className="rounded-xl border border-stone-300 py-3 font-semibold">
              {copied === "me" ? "Kopierad ✓" : `Kopiera länk – bara ${me?.name} + gemensamt`}
            </button>
          )}
          <p className="text-xs text-stone-500">Länken är hemlig. Dela den bara inom familjen.</p>
        </section>

        <section className="grid gap-2">
          <h3 className="font-semibold text-base">Exportera</h3>
          <a href={feed ? `${feed}?download=1` : undefined} className="rounded-xl border border-stone-300 py-3 font-semibold text-center">
            Ladda ner som .ics-fil
          </a>
        </section>

        <section className="grid gap-2">
          <h3 className="font-semibold text-base">Importera från Outlook</h3>
          <p className="text-stone-600">
            Spara kalendern som .ics i Outlook (Arkiv → Spara kalender) och välj filen här.
          </p>
          <input type="file" accept=".ics,text/calendar" onChange={(e) => onFile(e.target.files?.[0])} />
          {parsed && parsed.length > 0 && (
            <>
              <p>{parsed.length} aktiviteter hittades. Vems är de?</p>
              <div className="flex flex-wrap gap-2">
                <Chip active={importFor === null} color={sharedColor} label="Gemensamt" onClick={() => setImportFor(null)} />
                {members.map((m) => (
                  <Chip key={m.id} active={importFor === m.id} color={m.color} label={m.name} onClick={() => setImportFor(m.id)} />
                ))}
              </div>
              <button onClick={doImport} disabled={busy} className="rounded-xl bg-stone-900 text-white py-3 font-semibold disabled:opacity-60">
                {busy ? "Importerar…" : `Importera ${parsed.length} aktiviteter`}
              </button>
            </>
          )}
          {msg && <p>{msg}</p>}
        </section>
      </div>
    </Sheet>
  );
}
