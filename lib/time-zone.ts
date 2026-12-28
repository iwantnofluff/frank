// A date and time on the clock in a time zone, as a moment: for the server,
// whose own clock isn't the reader's. `month` counts from 0, as Date does.
export function momentIn(zone: string, year: number, month: number, day: number, hour = 0, minute = 0, second = 0): Date {
  const wall = Date.UTC(year, month, day, hour, minute, second);
  // The zone's distance from UTC at about then, and again at the moment
  // that gives, for a day the clocks change.
  const first = wall - offsetAt(zone, wall);
  return new Date(wall - offsetAt(zone, first));
}

function offsetAt(zone: string, at: number): number {
  const p = partsIn(zone, new Date(at));
  return Date.UTC(p.year, p.month, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000;
}

function partsIn(zone: string, at: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((x) => x.type === type)!.value);
  return { year: n("year"), month: n("month") - 1, day: n("day"), hour: n("hour"), minute: n("minute"), second: n("second") };
}

// The day it is there now, as this machine's own midnight on that date.
export function dayIn(zone: string, at: Date): Date {
  const { year, month, day } = partsIn(zone, at);
  return new Date(year, month, day);
}
