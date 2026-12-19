import type { MoneyTransaction } from "./types";

/**
 * Nettoskuld per par. Varje transaktion betyder att payer gav pengar till/för receiver,
 * alltså blir receiver skyldig payer. Returnerar bara par där någon är skyldig något.
 */
export function balances(txs: MoneyTransaction[]): { debtor: string; creditor: string; amount: number }[] {
  const net = new Map<string, number>(); // nyckel "a|b" (a<b): positivt = a är skyldig b
  for (const t of txs) {
    const [a, b] = [t.receiver_id, t.payer_id];
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    const sign = a < b ? 1 : -1;
    net.set(key, (net.get(key) ?? 0) + sign * Number(t.amount));
  }
  const out: { debtor: string; creditor: string; amount: number }[] = [];
  for (const [key, value] of net) {
    const rounded = Math.round(value * 100) / 100;
    if (Math.abs(rounded) < 0.01) continue;
    const [a, b] = key.split("|");
    out.push(rounded > 0 ? { debtor: a, creditor: b, amount: rounded } : { debtor: b, creditor: a, amount: -rounded });
  }
  return out.sort((x, y) => y.amount - x.amount);
}

export const kr = (n: number) =>
  `${n.toLocaleString("sv-SE", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} kr`;

/** Delar ett belopp lika på n personer, öresavrundat så att summan stämmer. */
export function splitEvenly(total: number, n: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  return Array.from({ length: n }, (_, i) => (base + (i < cents - base * n ? 1 : 0)) / 100);
}
