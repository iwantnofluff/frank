// Run with: node --experimental-strip-types --test lib/post-live.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { feedTileState, isLive, isOnInstagramYet, isOverdue, isPastDue, liveTiming } from "./post-live.ts";

const now = Date.parse("2026-10-13T09:00:00Z");

test("isLive — Approved and its Planned Date passed", () => {
  assert.equal(isLive({ stage: 5, scheduled_at: "2026-10-12T10:00:00Z" }, now), true);
  assert.equal(isLive({ stage: 5, scheduled_at: "2026-10-14T10:00:00Z" }, now), false);
});

test("isLive — never before Approved, whatever the date", () => {
  for (const stage of [1, 2, 3, 4]) assert.equal(isLive({ stage, scheduled_at: "2026-10-01T10:00:00Z" }, now), false);
});

test("isLive — a continuous project's Live Date, from the start of that day; no date, not live", () => {
  assert.equal(isLive({ stage: 5, scheduled_at: null, due_on: "2026-10-12" }, now), true);
  assert.equal(isLive({ stage: 5, scheduled_at: null, due_on: "2026-10-20" }, now), false);
  assert.equal(isLive({ stage: 5, scheduled_at: null, due_on: null }, now), false);
});

test("isOverdue — past its date and not live", () => {
  assert.equal(isOverdue({ stage: 3, scheduled_at: "2026-10-12T10:00:00Z" }, now), true);
  assert.equal(isOverdue({ stage: 4, scheduled_at: "2026-10-14T10:00:00Z" }, now), false);
  // Approved and past: live, not late.
  assert.equal(isOverdue({ stage: 5, scheduled_at: "2026-10-12T10:00:00Z" }, now), false);
});

test("isOverdue — a Live Date is late only from the day after; no date, never", () => {
  assert.equal(isOverdue({ stage: 3, scheduled_at: null, due_on: "2026-10-12" }, now), true);
  assert.equal(isOverdue({ stage: 3, scheduled_at: null, due_on: "2026-10-13" }, now), false);
  assert.equal(isOverdue({ stage: 3, scheduled_at: null, due_on: null }, now), false);
});


test("liveTiming — on time that day or before, late from the next day", () => {
  const planned = { scheduled_at: "2026-10-14T09:00:00" };
  assert.equal(liveTiming(planned, "scheduled", "2026-10-14T21:00:00"), "on_time");
  assert.equal(liveTiming(planned, "scheduled", "2026-10-13T08:00:00"), "on_time");
  assert.equal(liveTiming(planned, "scheduled", "2026-10-15T00:30:00"), "late");
  // A continuous project's Live Date, a plain date.
  assert.equal(liveTiming({ scheduled_at: null, due_on: "2026-10-14" }, "continuous", "2026-10-14T23:00:00"), "on_time");
  assert.equal(liveTiming({ scheduled_at: null, due_on: "2026-10-14" }, "continuous", "2026-10-15T10:00:00"), "late");
  assert.equal(liveTiming({ scheduled_at: null }, "scheduled", "2026-10-15T10:00:00"), null);
});

test("isOnInstagramYet — at Live with its date still ahead (Scheduled), not yet", () => {
  assert.equal(isOnInstagramYet({ stage: 6, scheduled_at: "2026-10-14T10:00:00Z" }, now), false);
  assert.equal(isOnInstagramYet({ stage: 6, scheduled_at: "2026-10-12T10:00:00Z" }, now), true);
  assert.equal(isOnInstagramYet({ stage: 6, scheduled_at: null }, now), true);
  assert.equal(isOnInstagramYet({ stage: 5, scheduled_at: "2026-10-12T10:00:00Z" }, now), true);
  assert.equal(isOnInstagramYet({ stage: 5, scheduled_at: "2026-10-14T10:00:00Z" }, now), false);
  assert.equal(isOnInstagramYet({ stage: 4, scheduled_at: "2026-10-12T10:00:00Z" }, now), false);
});

// A Feed tile's label (direct instruction, 1 Dec 2026).
test("feedTileState: Scheduled until due, Live once found, missing when due and not found", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  const ahead = { stage: 6, scheduled_at: "2026-12-04T12:30:00Z" };
  const due = { stage: 6, scheduled_at: "2026-11-30T12:30:00Z" };
  const approvedAhead = { stage: 5, scheduled_at: "2026-12-04T12:30:00Z" };
  const approvedDue = { stage: 5, scheduled_at: "2026-11-30T12:30:00Z" };
  const review = { stage: 4, scheduled_at: "2026-11-30T12:30:00Z" };
  // At Live, its date ahead: Scheduled, connected or not, found or not yet.
  assert.equal(feedTileState(ahead, null, true, now), "scheduled");
  assert.equal(feedTileState(ahead, null, false, now), "scheduled");
  // Found on Instagram: the real one stands for it when connected.
  assert.equal(feedTileState(due, "instagram", true, now), "hide");
  assert.equal(feedTileState(due, "instagram", false, now), "live");
  assert.equal(feedTileState(ahead, "instagram", true, now), "hide");
  // Due and not found: missing when connected; when not, Live only if moved
  // there, else its stage (25 Dec 2026).
  assert.equal(feedTileState(due, null, true, now), "missing");
  assert.equal(feedTileState(due, null, false, now), "live");
  assert.equal(feedTileState(approvedDue, null, true, now), "missing");
  assert.equal(feedTileState(approvedDue, null, false, now), "stage");
  // Set Live by hand once due: Live.
  assert.equal(feedTileState(due, "manual", true, now), "live");
  // Not live: its stage.
  assert.equal(feedTileState(approvedAhead, null, true, now), "stage");
  assert.equal(feedTileState(review, null, true, now), "stage");
});

test("a cancelled post is neither live nor late, whatever its date (phase255)", () => {
  const past = { stage: 7, scheduled_at: "2026-10-01T10:00:00Z", due_on: "2026-10-01" };
  assert.equal(isLive(past, now), false);
  assert.equal(isOverdue(past, now), false);
  assert.equal(isPastDue(past, now), false);
  assert.equal(feedTileState(past, null, true, now), "stage");
});
