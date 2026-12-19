"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isoDate } from "@/lib/dates";
import type { CleaningArea, CleaningCheck, CleaningTask, CleaningUnit } from "@/lib/types";

export type CleaningData = {
  units: CleaningUnit[];
  areas: CleaningArea[];
  tasks: CleaningTask[];
  checks: CleaningCheck[];
  days: number[];
  rotationStart: string;
};

export function useCleaning(weekStart: Date | null) {
  const [data, setData] = useState<CleaningData | null>(null);
  const week = weekStart ? isoDate(weekStart) : null;

  const reload = useCallback(async () => {
    if (!week) return;
    const sb = createClient();
    const [units, areas, tasks, checks, settings] = await Promise.all([
      sb.from("cleaning_units").select("*").order("sort_order"),
      sb.from("cleaning_areas").select("*").order("sort_order"),
      sb.from("cleaning_day_tasks").select("*").order("sort_order"),
      sb.from("cleaning_checks").select("*").eq("week_start", week),
      sb.from("settings").select("key,value").in("key", ["cleaning_days", "cleaning_rotation_start"]),
    ]);
    const s = Object.fromEntries((settings.data ?? []).map((r) => [r.key, r.value]));
    setData({
      units: (units.data ?? []) as CleaningUnit[],
      areas: (areas.data ?? []) as CleaningArea[],
      tasks: (tasks.data ?? []) as CleaningTask[],
      checks: (checks.data ?? []) as CleaningCheck[],
      days: String(s.cleaning_days ?? "1,2,3,4,5,0").split(",").map(Number),
      rotationStart: s.cleaning_rotation_start ?? "2026-12-21",
    });
  }, [week]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hämtar veckans data
    void reload();
  }, [reload]);

  return { data, reload };
}
