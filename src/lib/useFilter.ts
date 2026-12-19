"use client";

import { useEffect, useState } from "react";

export const SHARED = "shared";
const KEY = "kalender-filter";

/** Vilka personer (och "gemensamt") som visas. Tom mängd = alla. Sparas i telefonen. */
export function useCalendarFilter() {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- läser sparat filter
      if (raw) setSelected(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ignorera */
    }
  }, []);

  function update(next: Set<string>) {
    setSelected(next);
    localStorage.setItem(KEY, JSON.stringify([...next]));
  }

  return {
    selected,
    toggle: (id: string) => {
      const next = new Set(selected);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      update(next);
    },
    only: (id: string) => update(new Set([id])),
    clear: () => update(new Set()),
    matches: (memberId: string | null) => selected.size === 0 || selected.has(memberId ?? SHARED),
  };
}
