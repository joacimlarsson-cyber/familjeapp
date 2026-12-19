"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setError("Fel e-post eller lösenord.");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="flex-1 flex items-center justify-center px-6 safe-top">
      <form onSubmit={onSubmit} className="w-full max-w-sm bg-white rounded-3xl shadow-sm p-6 grid gap-4">
        <div className="text-center">
          <div className="text-5xl">🏡</div>
          <h1 className="text-2xl font-bold mt-2">Familjen Larsson</h1>
          <p className="text-stone-500 text-sm">Logga in för att fortsätta</p>
        </div>
        <label className="grid gap-1 text-sm">
          E-post
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-3 text-base" />
        </label>
        <label className="grid gap-1 text-sm">
          Lösenord
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-3 text-base" />
        </label>
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button disabled={busy} className="rounded-xl bg-stone-900 text-white py-3 font-semibold disabled:opacity-60">
          {busy ? "Loggar in…" : "Logga in"}
        </button>
      </form>
    </main>
  );
}
