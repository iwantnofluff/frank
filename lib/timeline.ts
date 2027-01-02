import { dateKey } from "./calendar-weeks.ts";

// A Project's Timeline (components/project/ProjectTimeline.tsx).

// How many of a post's versions slide out; the rest are on its page.
export const SHOWN_VERSIONS = 6;
const GAP = 10;
// A quiet stretch this long, in days, is said between its two dates.
const LONG_GAP = 7;

// The days with something on, and today, in its own month, with or without;
// what has no date, apart. `gap` is the days since the one before, when long. `items` come in date order.
export function timelineDays<T extends { dt: Date | null }>(items: T[], month: Date, now: Date): { days: { date: Date; items: T[]; gap: number | null }[]; undated: T[] } {
  const byDay = new Map<string, { date: Date; items: T[] }>();
  const add = (date: Date) => {
    const key = dateKey(date);
    if (!byDay.has(key)) byDay.set(key, { date, items: [] });
    return byDay.get(key)!;
  };
  for (const item of items) if (item.dt) add(item.dt).items.push(item);
  if (now.getFullYear() === month.getFullYear() && now.getMonth() === month.getMonth()) add(now);
  const days = [...byDay.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return {
    days: days.map((day, i) => {
      // Rounded, for a day an hour short as the clocks change.
      const since = i ? Math.round((midnight(day.date) - midnight(days[i - 1].date)) / 86_400_000) : 0;
      return { ...day, gap: since >= LONG_GAP ? since : null };
    }),
    undated: items.filter((i) => !i.dt),
  };
}

export interface Fan {
  // Each card's place from where the stack sits, newest first.
  x: number[];
  // How wide they are together.
  width: number;
}

// Cards side by side in the order they were made: the oldest stays where the
// stack is and the newer ones go out to its right. `widths` come newest
// first. Past the row's end, they scroll (ProjectTimeline).
export function fanOut(widths: number[]): Fan {
  const x: number[] = [];
  let at = 0;
  for (let i = widths.length - 1; i >= 0; i--) {
    x[i] = at;
    at += widths[i] + GAP;
  }
  return { x, width: Math.max(0, at - GAP) };
}
