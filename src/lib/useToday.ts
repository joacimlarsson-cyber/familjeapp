"use client";

import { useEffect, useState } from "react";

/** Dagens datum, satt i webbläsaren (inte vid byggtid). */
export function useToday(): Date | null {
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- klockan läses bara i webbläsaren
    setToday(new Date());
  }, []);
  return today;
}
