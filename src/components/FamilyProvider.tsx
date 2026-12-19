"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Member } from "@/lib/types";

type FamilyState = {
  members: Member[];
  me: Member | null;
  sharedColor: string;
  loading: boolean;
  reload: () => Promise<void>;
};

const FamilyContext = createContext<FamilyState | null>(null);

export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [me, setMe] = useState<Member | null>(null);
  const [sharedColor, setSharedColor] = useState("#64748b");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const supabase = createClient();
    const [{ data: auth }, { data: rows }, { data: setting }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("members").select("*").order("sort_order"),
      supabase.from("settings").select("value").eq("key", "shared_color").maybeSingle(),
    ]);
    const list = (rows ?? []) as Member[];
    setMembers(list);
    setMe(list.find((m) => m.user_id === auth.user?.id) ?? null);
    if (setting?.value) setSharedColor(setting.value);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar data vid start
    void reload();
  }, [reload]);

  return (
    <FamilyContext.Provider value={{ members, me, sharedColor, loading, reload }}>
      {children}
    </FamilyContext.Provider>
  );
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error("useFamily måste användas inuti FamilyProvider");
  return ctx;
}
