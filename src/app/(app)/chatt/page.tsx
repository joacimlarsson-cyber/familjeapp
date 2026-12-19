"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";
import { MemberDot } from "@/components/MemberDot";
import { resizeImage } from "@/lib/image";
import { notify } from "@/lib/notify";
import { formatTime, sameDay, formatDayLong } from "@/lib/dates";
import type { ChatMessage } from "@/lib/types";

const PAGE = 50;

export default function ChatPage() {
  const { me, members } = useFamily();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const signUrls = useCallback(async (msgs: ChatMessage[]) => {
    const paths = msgs.map((m) => m.image_path).filter((p): p is string => !!p);
    if (paths.length === 0) return;
    const { data } = await createClient().storage.from("chat").createSignedUrls(paths, 60 * 60 * 6);
    setUrls((prev) => {
      const next = { ...prev };
      for (const d of data ?? []) if (d.path && d.signedUrl) next[d.path] = d.signedUrl;
      return next;
    });
  }, []);

  const markRead = useCallback(async () => {
    if (!me) return;
    await createClient().from("chat_reads").upsert({ member_id: me.id, last_read_at: new Date().toISOString() });
  }, [me]);

  // Hämta senaste meddelandena och lyssna efter nya
  useEffect(() => {
    if (!me) return;
    const sb = createClient();
    (async () => {
      const { data } = await sb.from("chat_messages").select("*").order("created_at", { ascending: false }).limit(PAGE);
      const list = ((data ?? []) as ChatMessage[]).reverse();
      setMessages(list);
      setHasMore((data ?? []).length === PAGE);
      await signUrls(list);
      await markRead();
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView());
    })();
    const channel = sb.channel("chat")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, async (payload) => {
        const msg = payload.new as ChatMessage;
        setMessages((prev) => (prev && !prev.some((m) => m.id === msg.id) ? [...prev, msg] : prev));
        await signUrls([msg]);
        await markRead();
        requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_messages" }, (payload) => {
        const id = (payload.old as { id: string }).id;
        setMessages((prev) => prev?.filter((m) => m.id !== id) ?? null);
      })
      .subscribe();
    return () => void sb.removeChannel(channel);
  }, [me, signUrls, markRead]);

  async function loadOlder() {
    if (!messages?.length) return;
    const { data } = await createClient().from("chat_messages").select("*")
      .lt("created_at", messages[0].created_at).order("created_at", { ascending: false }).limit(PAGE);
    const older = ((data ?? []) as ChatMessage[]).reverse();
    setMessages([...older, ...messages]);
    setHasMore((data ?? []).length === PAGE);
    await signUrls(older);
  }

  async function post(body: string | null, imagePath: string | null) {
    if (!me) return;
    const { data, error } = await createClient().from("chat_messages")
      .insert({ author_id: me.id, body, image_path: imagePath }).select().single();
    if (error || !data) return alert("Kunde inte skicka: " + (error?.message ?? ""));
    const msg = data as ChatMessage;
    setMessages((prev) => (prev && !prev.some((m) => m.id === msg.id) ? [...prev, msg] : prev));
    if (imagePath) await signUrls([msg]);
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }));
    notify("chat", msg.id);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setText("");
    await post(body, null);
    setSending(false);
  }

  async function sendImage(file: File | undefined) {
    if (!file || !me) return;
    setSending(true);
    try {
      const blob = await resizeImage(file);
      const path = `${me.id}/${crypto.randomUUID()}.jpg`;
      const { error } = await createClient().storage.from("chat").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      await post(text.trim() || null, path);
      setText("");
    } catch (err) {
      alert("Kunde inte skicka bilden: " + (err as Error).message);
    } finally {
      setSending(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function remove(m: ChatMessage) {
    if (!confirm("Ta bort meddelandet?")) return;
    const sb = createClient();
    await sb.from("chat_messages").delete().eq("id", m.id);
    if (m.image_path) await sb.storage.from("chat").remove([m.image_path]);
    setMessages((prev) => prev?.filter((x) => x.id !== m.id) ?? null);
  }

  const member = (id: string) => members.find((x) => x.id === id);

  return (
    <main className="mx-auto w-full max-w-lg px-3 pt-6 safe-top" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 130px)" }}>
      <h1 className="text-2xl font-bold mb-3 px-1">Familjechatten</h1>
      {messages === null && <p className="text-stone-500 px-1">Laddar…</p>}
      {hasMore && (
        <button onClick={loadOlder} className="mx-auto mb-3 block rounded-full bg-white px-4 py-1 text-sm shadow-sm">Visa äldre</button>
      )}
      {messages?.length === 0 && <p className="text-stone-500 px-1">Inga meddelanden än. Skriv något!</p>}
      <ul className="grid gap-1.5">
        {messages?.map((m, i) => {
          const prev = messages[i - 1];
          const mine = m.author_id === me?.id;
          const author = member(m.author_id);
          const when = new Date(m.created_at);
          const newDay = !prev || !sameDay(new Date(prev.created_at), when);
          const showName = !mine && (newDay || prev.author_id !== m.author_id);
          return (
            <li key={m.id}>
              {newDay && <p className="my-3 text-center text-xs text-stone-500">{formatDayLong(when)}</p>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[80%]">
                  {showName && (
                    <p className="mb-0.5 ml-2 flex items-center gap-1 text-xs text-stone-500">
                      <MemberDot color={author?.color ?? "#999"} size={8} /> {author?.name}
                    </p>
                  )}
                  <div
                    className={`overflow-hidden rounded-2xl ${mine ? "bg-blue-600 text-white" : "bg-white"} shadow-sm`}
                    style={!mine && author ? { borderLeft: `4px solid ${author.color}` } : undefined}>
                    {m.image_path && (
                      urls[m.image_path]
                        // eslint-disable-next-line @next/next/no-img-element -- tillfällig signerad länk
                        ? <img src={urls[m.image_path]} alt="Bild i chatten" onClick={() => setViewer(urls[m.image_path!])}
                            className="block max-h-80 w-full object-cover" />
                        : <div className="h-40 w-56 animate-pulse bg-stone-200" />
                    )}
                    {m.body && <p className="whitespace-pre-wrap break-words px-3 py-2">{m.body}</p>}
                  </div>
                  <p className={`mt-0.5 text-[10px] text-stone-400 ${mine ? "text-right mr-2" : "ml-2"}`}>
                    {formatTime(when)}
                    {(mine || me?.is_admin) && (
                      <button onClick={() => remove(m)} className="ml-2 underline">ta bort</button>
                    )}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div ref={bottomRef} />

      <form onSubmit={send} className="fixed inset-x-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 58px)" }}>
        <div className="mx-auto flex max-w-lg items-end gap-2 px-3 py-2">
          <button type="button" onClick={() => fileRef.current?.click()} disabled={sending}
            className="h-10 w-10 shrink-0 rounded-full bg-stone-100 text-xl" aria-label="Skicka bild">📷</button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => sendImage(e.target.files?.[0])} />
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} placeholder="Skriv ett meddelande…"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); void send(e); } }}
            className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-stone-300 px-3 py-2 text-base" />
          <button disabled={sending || !text.trim()} className="h-10 shrink-0 rounded-full bg-blue-600 px-4 font-semibold text-white disabled:opacity-40">
            {sending ? "…" : "Skicka"}
          </button>
        </div>
      </form>

      {viewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90" onClick={() => setViewer(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- helskärmsvisning */}
          <img src={viewer} alt="Bild i helskärm" className="max-h-full max-w-full" />
        </div>
      )}
    </main>
  );
}
