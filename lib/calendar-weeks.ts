// Ported from the prototype's renderList()/renderWeek()/tableRows() week
// math exactly: Mon-Sun weeks spanning the full calendar month (including
// the lead-in/trailing days from adjacent months needed to complete the
// first and last week), the single Mon-Sun week containing a given date,
// and the ISO 8601 week number shown on each week's band.
export function getMonthWeeks(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));

  const weeks: Date[][] = [];
  for (const cursor = new Date(start); cursor <= last; cursor.setDate(cursor.getDate() + 7)) {
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(cursor);
      dt.setDate(cursor.getDate() + i);
      days.push(dt);
    }
    weeks.push(days);
  }
  return weeks;
}

export function getWeekDays(date: Date): Date[] {
  const start = new Date(date);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(start);
    dt.setDate(start.getDate() + i);
    days.push(dt);
  }
  return days;
}

// Next month, when today's week runs into it: its table starts with this
// week. With the days still to come in that table, today up to `to`. Null
// while the week is all in today's month.
export function nextMonthNow(today: Date): { month: Date; from: Date; to: Date } | null {
  const sunday = getWeekDays(today)[6];
  if (sunday.getMonth() === today.getMonth()) return null;
  const month = new Date(sunday.getFullYear(), sunday.getMonth(), 1);
  const last = getMonthWeeks(month.getFullYear(), month.getMonth()).at(-1)![6];
  return {
    month,
    from: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    to: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1),
  };
}

// The month a project opens on (direct instruction, 28 Dec 2026): next
// month once its table has this week in it, so what's coming up is there,
// as long as something is; else today's. `dates` are its posts' dates.
export function openingMonth(dates: (string | null | undefined)[], today: Date): Date {
  const next = nextMonthNow(today);
  if (!next) return today;
  const ahead = dates.some((d) => {
    const at = d ? new Date(d) : null;
    return at && at >= next.from && at < next.to;
  });
  return ahead ? next.month : today;
}

// The 42-cell (6 full weeks) month grid for "Calendar" mode, trimmed to 35
// (5 weeks) when the 6th week is entirely outside the month — same
// trimming rule as the prototype's renderCal().
export function getMonthGridDays(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  let days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(start);
    dt.setDate(start.getDate() + i);
    days.push(dt);
  }
  while (days.length > 35 && days[35].getMonth() !== month) {
    days = days.slice(0, 35);
  }
  return days;
}

export function isoWeekNumber(date: Date): number {
  const t = new Date(date);
  t.setDate(t.getDate() + 4 - ((t.getDay() + 6) % 7));
  return Math.ceil(((t.getTime() - new Date(t.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7);
}

// Local calendar-day key (YYYY-MM-DD) — creatives are grouped into a
// week's day by the same local calendar date a person would read off a
// scheduled_at timestamp, not by its UTC instant.
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// A post's time, as the planner shows it: 09:30.
export function timeOf(dt: Date) {
  return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
}
