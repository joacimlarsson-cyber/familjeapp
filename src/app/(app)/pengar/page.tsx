"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { Chip } from "@/components/EventForm";
import { MemberDot } from "@/components/MemberDot";
import { Card, Page } from "@/components/Page";
import { Sheet } from "@/components/Sheet";
import { balances, kr, splitEvenly } from "@/lib/money";
import { notify } from "@/lib/notify";
import { isoDate } from "@/lib/dates";
import type { MoneyTransaction } from "@/lib/types";

type Draft = { kind: "expense" | "payment"; payer?: string; receivers?: string[]; amount?: number };

export default function MoneyPage() {
  const { members, me } = useFamily();
  const [txs, setTxs] = useState<MoneyTransaction[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showAll, setShowAll] = useState(false);

  const reload = useCallback(async () => {
    const { data } = await createClient().from("money_transactions").select("*")
      .order("happened_on", { ascending: false }).order("created_at", { ascending: false });
    setTxs((data ?? []) as MoneyTransaction[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar transaktioner
    void reload();
  }, [reload]);

  const debts = useMemo(() => balances(txs ?? []), [txs]);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? "?";
  const color = (id: string) => members.find((m) => m.id === id)?.color ?? "#999";

  const iOwe = debts.filter((d) => d.debtor === me?.id);
  const owedToMe = debts.filter((d) => d.creditor === me?.id);
  const history = showAll ? txs ?? [] : (txs ?? []).filter((t) => me && (t.payer_id === me.id || t.receiver_id === me.id));

  async function remove(t: MoneyTransaction) {
    if (!confirm("Ta bort raden?")) return;
    await createClient().from("money_transactions").delete().eq("id", t.id);
    await reload();
  }

  return (
    <Page title="Skulder">
      <div className="grid grid-cols-2 gap-2 mb-4">
        <button onClick={() => setDraft({ kind: "expense" })} className="rounded-xl bg-stone-900 text-white py-3 font-semibold">
          + Jag lade ut
        </button>
        <button onClick={() => setDraft({ kind: "payment" })} className="rounded-xl border border-stone-300 bg-white py-3 font-semibold">
          Betala tillbaka
        </button>
      </div>

      {me && (
        <Card className="mb-4">
          <h2 className="font-semibold mb-2">Mitt saldo</h2>
          {iOwe.length === 0 && owedToMe.length === 0 && <p className="text-sm text-stone-500">Du är kvitt med alla 🎉</p>}
          <ul className="grid gap-2">
            {iOwe.map((d) => (
              <li key={d.creditor} className="flex items-center gap-2">
                <MemberDot color={color(d.creditor)} />
                <span className="flex-1">Du är skyldig <b>{name(d.creditor)}</b></span>
                <span className="font-semibold text-red-600">{kr(d.amount)}</span>
                <button onClick={() => setDraft({ kind: "payment", payer: me.id, receivers: [d.creditor], amount: d.amount })}
                  className="rounded-lg bg-stone-100 px-2 py-1 text-xs font-semibold">Betala</button>
              </li>
            ))}
            {owedToMe.map((d) => (
              <li key={d.debtor} className="flex items-center gap-2">
                <MemberDot color={color(d.debtor)} />
                <span className="flex-1"><b>{name(d.debtor)}</b> är skyldig dig</span>
                <span className="font-semibold text-green-700">{kr(d.amount)}</span>
                <button onClick={() => setDraft({ kind: "payment", payer: d.debtor, receivers: [me.id], amount: d.amount })}
                  className="rounded-lg bg-stone-100 px-2 py-1 text-xs font-semibold">Fått betalt</button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mb-4">
        <h2 className="font-semibold mb-2">Hela familjen</h2>
        {debts.length === 0 ? (
          <p className="text-sm text-stone-500">Ingen är skyldig någon något.</p>
        ) : (
          <ul className="grid gap-1.5 text-sm">
            {debts.map((d) => (
              <li key={d.debtor + d.creditor} className="flex items-center gap-2">
                <MemberDot color={color(d.debtor)} size={10} />
                <span className="flex-1">{name(d.debtor)} → {name(d.creditor)}</span>
                <span className="font-semibold">{kr(d.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="flex items-center justify-between mb-2">
        <h2 className="font-semibold">Historik</h2>
        <button onClick={() => setShowAll(!showAll)} className="text-sm text-blue-600">{showAll ? "Visa bara mina" : "Visa alla"}</button>
      </div>
      <ul className="grid gap-2">
        {history.map((t) => (
          <li key={t.id}>
            <Card className="!p-3 text-sm">
              <div className="flex items-start gap-2">
                <span>{t.kind === "expense" ? "🧾" : "💸"}</span>
                <div className="flex-1">
                  <p>
                    {t.kind === "expense"
                      ? <><b>{name(t.payer_id)}</b> lade ut för <b>{name(t.receiver_id)}</b></>
                      : <><b>{name(t.payer_id)}</b> betalade tillbaka till <b>{name(t.receiver_id)}</b></>}
                  </p>
                  <p className="text-xs text-stone-500">{t.happened_on}{t.description ? ` · ${t.description}` : ""}</p>
                </div>
                <span className="font-semibold">{kr(Number(t.amount))}</span>
              </div>
              {me && (t.created_by === me.id || me.is_admin) && (
                <button onClick={() => remove(t)} className="mt-1 text-xs text-red-600">Ta bort</button>
              )}
            </Card>
          </li>
        ))}
        {txs && history.length === 0 && <p className="text-sm text-stone-500">Inget registrerat än.</p>}
      </ul>

      {draft && <TxSheet draft={draft} onClose={() => setDraft(null)} onSaved={reload} />}
    </Page>
  );
}

function TxSheet({ draft, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => Promise<void> }) {
  const { members, me } = useFamily();
  const expense = draft.kind === "expense";
  const [payer, setPayer] = useState(draft.payer ?? me?.id ?? "");
  const [receivers, setReceivers] = useState<string[]>(draft.receivers ?? []);
  const [amount, setAmount] = useState(draft.amount ? String(draft.amount) : "");
  const [perPerson, setPerPerson] = useState(false);
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(isoDate(new Date()));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const value = Number(amount.replace(",", ".").replace(/\s/g, ""));
  const validReceivers = receivers.filter((r) => r !== payer);
  const shares = perPerson ? validReceivers.map(() => value) : splitEvenly(value || 0, Math.max(1, validReceivers.length));

  function toggleReceiver(id: string) {
    if (!expense) return setReceivers([id]);
    setReceivers(receivers.includes(id) ? receivers.filter((r) => r !== id) : [...receivers, id]);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    if (!(value > 0)) return setError("Skriv ett belopp.");
    if (validReceivers.length === 0) return setError(expense ? "Välj vem du lade ut för." : "Välj vem som fick pengarna.");
    setBusy(true);
    const rows = validReceivers.map((r, i) => ({
      payer_id: payer, receiver_id: r, amount: shares[i], kind: draft.kind,
      description: description.trim() || null, happened_on: date, created_by: me.id,
    }));
    const { data, error } = await createClient().from("money_transactions").insert(rows).select("id");
    setBusy(false);
    if (error) return setError(error.message.includes("row-level") ? "Du kan bara registrera sådant du själv är med i." : error.message);
    for (const row of data ?? []) notify("money", row.id);
    await onSaved();
    onClose();
  }

  return (
    <Sheet title={expense ? "Lagt ut pengar" : "Återbetalning"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4">
        <div>
          <p className="text-sm font-medium mb-2">{expense ? "Vem betalade?" : "Vem betalar tillbaka?"}</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => <Chip key={m.id} active={payer === m.id} color={m.color} label={m.name} onClick={() => setPayer(m.id)} />)}
          </div>
        </div>
        <div>
          <p className="text-sm font-medium mb-2">{expense ? "För vem? (välj en eller flera)" : "Till vem?"}</p>
          <div className="flex flex-wrap gap-2">
            {members.filter((m) => m.id !== payer).map((m) => (
              <Chip key={m.id} active={receivers.includes(m.id)} color={m.color} label={m.name} onClick={() => toggleReceiver(m.id)} />
            ))}
          </div>
        </div>
        <label className="grid gap-1 text-sm">
          Belopp (kr)
          <input inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0"
            className="rounded-xl border border-stone-300 px-3 py-2 text-base" />
        </label>
        {expense && validReceivers.length > 1 && (
          <div className="grid gap-1 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={!perPerson} onChange={() => setPerPerson(false)} /> Totalt – dela lika
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={perPerson} onChange={() => setPerPerson(true)} /> Belopp per person
            </label>
            {value > 0 && <p className="text-stone-500">Var och en blir skyldig {kr(shares[0])}.</p>}
          </div>
        )}
        <input placeholder={expense ? "Vad gällde det? T.ex. Bio" : "Kommentar (valfritt)"} value={description}
          onChange={(e) => setDescription(e.target.value)} className="rounded-xl border border-stone-300 px-3 py-2 text-base" />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-stone-300 px-3 py-2 text-base bg-white" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="rounded-xl bg-stone-900 text-white py-3 font-semibold disabled:opacity-60">Spara</button>
      </form>
    </Sheet>
  );
}
