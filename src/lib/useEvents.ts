"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CalendarEvent } from "@/lib/types";

/** Hämtar alla händelser. En familj har få nog att läsa allt och räkna fram upprepningar lokalt. */
export function useEvents() {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);

  const reload = useCallback(async () => {
    const { data } = await createClient().from("events").select("*").order("starts_at");
    setEvents((data ?? []) as CalendarEvent[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar data vid start
    void reload();
  }, [reload]);

  return { events, reload };
}
