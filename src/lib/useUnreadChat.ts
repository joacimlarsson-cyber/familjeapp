"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyProvider";

/** Antal olästa chattmeddelanden från andra. Nollställs när man är i chatten. */
export function useUnreadChat(inChat: boolean) {
  const { me } = useFamily();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!me || inChat) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- i chatten finns inget oläst
      setCount(0);
      return;
    }
    const sb = createClient();
    let cancelled = false;
    async function load() {
      const { data: read } = await sb.from("chat_reads").select("last_read_at").eq("member_id", me!.id).maybeSingle();
      let q = sb.from("chat_messages").select("id", { count: "exact", head: true }).neq("author_id", me!.id);
      if (read?.last_read_at) q = q.gt("created_at", read.last_read_at);
      const { count } = await q;
      if (!cancelled) setCount(count ?? 0);
    }
    void load();
    const channel = sb.channel("unread-" + me.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, () => void load())
      .subscribe();
    return () => {
      cancelled = true;
      void sb.removeChannel(channel);
    };
  }, [me, inChat]);

  return count;
}
