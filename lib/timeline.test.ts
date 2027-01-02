import { test } from "node:test";
import assert from "node:assert/strict";
import { dateKey } from "./calendar-weeks.ts";
import { fanOut, timelineDays } from "./timeline.ts";

const on = (d: number, h = 0) => ({ dt: new Date(2027, 0, d, h) });

test("days with something due, and today in its month, in order; undated apart", () => {
  const none = { dt: null };
  const { days, undated } = timelineDays([on(1), on(5), on(5, 9), none], new Date(2027, 0, 1), new Date(2027, 0, 3, 15));
  assert.deepEqual(days.map((d) => [d.date.getDate(), d.items.length]), [[1, 1], [3, 0], [5, 2]]);
  assert.deepEqual(undated, [none]);
  // Today with something due is that day, once; not in another month.
  assert.equal(timelineDays([on(3)], new Date(2027, 0, 1), new Date(2027, 0, 3, 15)).days.length, 1);
  assert.equal(timelineDays([on(3)], new Date(2027, 1, 1), new Date(2027, 0, 9)).days.length, 1);
});

test("a week or more between two dates is counted; less isn't", () => {
  const gaps = (...d: number[]) => timelineDays(d.map((n) => on(n, n % 2 ? 9 : 0)), new Date(2027, 0, 1), new Date(2027, 5, 1)).days.map((x) => x.gap);
  assert.deepEqual(gaps(1, 7, 14, 23), [null, null, 7, 9]);
});

test("a planner says its empty days, three or more, today's with them", () => {
  const run = (shown: number[], now: Date, hidden: number[] = []) =>
    timelineDays(shown.map((n) => on(n, n % 2 ? 9 : 0)), new Date(2027, 0, 1), now, new Set([...shown, ...hidden].map((n) => dateKey(new Date(2027, 0, n))))).days.map((x) => [x.date.getDate(), x.gap]);
  const away = new Date(2027, 5, 1);
  assert.deepEqual(run([1, 4, 8], away), [[1, null], [4, null], [8, 3]]);
  // A post the filters hide is in between.
  assert.deepEqual(run([1, 8], away, [5]), [[1, null], [8, null]]);
  // Today, empty, splits a stretch without hiding it.
  assert.deepEqual(run([1, 6], new Date(2027, 0, 3)), [[1, null], [3, 1], [6, 2]]);
  assert.deepEqual(run([1, 6], new Date(2027, 0, 3), [3]), [[1, null], [3, null], [6, null]]);
});

test("the oldest stays put, the newer ones to its right", () => {
  assert.deepEqual(fanOut([80, 60, 100]), { x: [180, 110, 0], width: 260 });
  assert.deepEqual(fanOut([80]), { x: [0], width: 80 });
});
