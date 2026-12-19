import { addDays, parseIsoDate } from "./dates";
import type { CleaningArea, CleaningUnit } from "./types";

export type DaySlot = { weekday: number; date: Date; unit: CleaningUnit };
export type AreaSlot = { area: CleaningArea; unit: CleaningUnit };

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Antal hela veckor mellan rotationsstart och veckan som börjar weekStart. */
export function weeksSince(rotationStart: string, weekStart: Date): number {
  const start = parseIsoDate(rotationStart);
  return Math.round((weekStart.getTime() - start.getTime()) / (7 * 86400000));
}

/**
 * Vardagsstädning: varje dag i `days` får ett lag. Varje vecka flyttar alla lag
 * fram en dag, så att alla får alla dagar i tur och ordning.
 */
export function daySchedule(units: CleaningUnit[], days: number[], weekStart: Date, rotationStart: string): DaySlot[] {
  if (units.length === 0) return [];
  const w = weeksSince(rotationStart, weekStart);
  return days.map((weekday, i) => ({
    weekday,
    date: addDays(weekStart, mod(weekday - 1, 7)), // mån=1 → +0, sön=0 → +6
    unit: units[mod(i - w, units.length)],
  }));
}

/** Lördagsstädning: varje område får ett lag, och lagen flyttar ett område per vecka. */
export function saturdaySchedule(units: CleaningUnit[], areas: CleaningArea[], weekStart: Date, rotationStart: string): AreaSlot[] {
  if (units.length === 0) return [];
  const w = weeksSince(rotationStart, weekStart);
  return areas.map((area, i) => ({ area, unit: units[mod(i - w, units.length)] }));
}
