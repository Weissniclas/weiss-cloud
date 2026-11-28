import { addDaysToDate, berlinDateInfo, berlinToUtcIso } from "./berlin-time";
import type { Database } from "@weiss-cloud/db";

export type Platform = Database["public"]["Enums"]["platform"];
export type Slot = { weekday: number; time_of_day: string; platforms: Platform[]; active: boolean };

/**
 * First weekly slot after `from` (+ lead time) that is not taken yet.
 * `taken` holds the UTC ISO instants of already scheduled posts of this client.
 */
export function nextFreeSlot(
  slots: Slot[],
  taken: Iterable<string>,
  from: Date = new Date(),
  { leadMinutes = 60, horizonDays = 120 } = {},
): { at: string; platforms: Platform[] } | null {
  const active = slots.filter((s) => s.active);
  if (active.length === 0) return null;
  const takenMs = new Set([...taken].map((t) => new Date(t).getTime()));
  const earliest = from.getTime() + leadMinutes * 60_000;
  const startDate = berlinDateInfo(from).date;

  for (let day = 0; day <= horizonDays; day++) {
    const date = addDaysToDate(startDate, day);
    const weekday = berlinDateInfo(new Date(`${date}T12:00:00Z`)).weekday;
    const candidates = active
      .filter((s) => s.weekday === weekday)
      .map((s) => ({ at: berlinToUtcIso(date, s.time_of_day.slice(0, 5)), platforms: s.platforms }))
      .sort((a, b) => a.at.localeCompare(b.at));
    for (const c of candidates) {
      const ms = new Date(c.at).getTime();
      if (ms >= earliest && !takenMs.has(ms)) return c;
    }
  }
  return null;
}

export const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;
