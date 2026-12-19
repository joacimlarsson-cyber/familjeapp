"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addDays, isoDate, parseIsoDate } from "@/lib/dates";
import type { Meal, MealDefault } from "@/lib/types";

/** Matsedeln för veckan som börjar `from` (YYYY-MM-DD) plus standardschemat. */
export function useMeals(from: string | null) {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [defaults, setDefaults] = useState<MealDefault[]>([]);

  const reload = useCallback(async () => {
    if (!from) return;
    const sb = createClient();
    const to = isoDate(addDays(parseIsoDate(from), 6));
    const [m, d] = await Promise.all([
      sb.from("meals").select("*").gte("date", from).lte("date", to),
      sb.from("meal_defaults").select("*"),
    ]);
    setMeals((m.data ?? []) as Meal[]);
    setDefaults((d.data ?? []) as MealDefault[]);
  }, [from]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar veckans matsedel
    void reload();
  }, [reload]);

  return { meals, defaults, reload };
}
