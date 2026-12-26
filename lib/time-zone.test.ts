import { test } from "node:test";
import assert from "node:assert/strict";
import { momentIn, monthIn } from "./time-zone.ts";

test("a month starts at the reader's own midnight", () => {
  assert.equal(momentIn("Asia/Kolkata", 2026, 11, 1).toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(momentIn("UTC", 2026, 11, 1).toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(momentIn("America/New_York", 2026, 12, 1).toISOString(), "2027-01-01T05:00:00.000Z");
  // Either side of the clocks changing.
  assert.equal(momentIn("Europe/London", 2026, 2, 1).toISOString(), "2026-03-01T00:00:00.000Z");
  assert.equal(momentIn("Europe/London", 2026, 3, 1).toISOString(), "2026-03-31T23:00:00.000Z");
  assert.equal(momentIn("Europe/London", 2026, 9, 31, 23, 59, 59).toISOString(), "2026-10-31T23:59:59.000Z");
});

test("the month is the one it is there", () => {
  const at = new Date("2026-12-31T20:00:00Z");
  assert.deepEqual(monthIn("Asia/Kolkata", at), { year: 2027, month: 0 });
  assert.deepEqual(monthIn("UTC", at), { year: 2026, month: 11 });
});
