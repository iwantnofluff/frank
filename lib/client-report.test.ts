import { test } from "node:test";
import assert from "node:assert/strict";
import { axisTicks, buildReport, growthIn, monthOptions, periodOf, showsInstagram, type RPost, type RProject } from "./client-report.ts";

const NOW = new Date(2026, 11, 25, 12);
const at = (day: number, month = 12) => new Date(2026, month - 1, day, 10).toISOString();
const planner: RProject = { id: "p", name: "Planner", type: "Social Media", delivery: "scheduled", archived: false };
const web: RProject = { id: "w", name: "Site", type: "Web", delivery: "continuous", archived: false };
const post = (o: Partial<RPost> & { id: string }): RPost => ({
  name: o.id, projectId: "p", format: "ig_feed", stage: 5, exception: null, approvedAt: null, scheduledAt: null, dueOn: null, liveAt: null, permalink: null, ...o,
});
const ids = (list: { post: RPost }[]) => list.map((i) => i.post.id);

test("a planner's post is delivered the day it went live, else its planned day once approved", () => {
  const r = buildReport([planner], [
    post({ id: "live-late", stage: 6, scheduledAt: at(28, 11), liveAt: at(2) }),
    post({ id: "planned-day", scheduledAt: at(10) }),
    post({ id: "still-to-come", scheduledAt: at(28) }),
    post({ id: "not-approved", stage: 4, scheduledAt: at(5) }),
    post({ id: "last-month", scheduledAt: at(20, 11) }),
  ], periodOf("m:2026-12", NOW), NOW);
  assert.deepEqual(ids(r.delivered), ["planned-day", "live-late"]);
  assert.equal(r.deliveredBefore, 1);
  assert.equal(r.deliveredPosts, 2);
  assert.deepEqual(r.byFormat, [{ format: "ig_feed", count: 2 }]);
});

test("other work is delivered the day it was approved, and isn't counted as a contract's posts", () => {
  const r = buildReport([web], [
    post({ id: "page", projectId: "w", approvedAt: at(4), dueOn: "2026-12-30" }),
    post({ id: "older", projectId: "w", approvedAt: at(4, 10) }),
  ], periodOf("30", NOW), NOW);
  assert.deepEqual(ids(r.delivered), ["page"]);
  assert.equal(r.deliveredPosts, 0);
  // Approved already: not still to come.
  assert.deepEqual(r.next, []);
});

test("waiting is what's with the client now, not what they've sent back; next is the coming 30 days", () => {
  const r = buildReport([planner, web, { ...planner, id: "old", archived: true }], [
    post({ id: "undated", stage: 4 }),
    post({ id: "soon", stage: 4, scheduledAt: at(27) }),
    post({ id: "sent-back", stage: 4, exception: "changes_requested", scheduledAt: at(26) }),
    post({ id: "archived", projectId: "old", stage: 4, scheduledAt: at(27) }),
    post({ id: "due-today", projectId: "w", stage: 2, dueOn: "2026-12-25" }),
    post({ id: "gone-by", stage: 2, scheduledAt: at(20) }),
    post({ id: "far-off", stage: 1, scheduledAt: new Date(2027, 2, 1).toISOString() }),
  ], periodOf("30", NOW), NOW);
  assert.deepEqual(ids(r.waiting), ["soon", "undated"]);
  assert.deepEqual(ids(r.next), ["due-today", "sent-back", "soon"]);
});

test("a month is set against the month before, a rolling period against the same length", () => {
  const jan = periodOf("m:2027-01", NOW);
  assert.equal(jan.prevSince.getTime(), new Date(2026, 11, 1).getTime());
  assert.equal(jan.prevLabel, "in December 2026");
  const p = periodOf("30", NOW);
  assert.equal(p.since.getTime() - p.prevSince.getTime(), 30 * 86_400_000);
  assert.deepEqual(monthOptions(at(20, 10), NOW).map((m) => m.id), ["m:2026-12", "m:2026-11", "m:2026-10"]);
  assert.equal(monthOptions(null, NOW).length, 1);
});

test("growth counts from the last reading before the period, else the first since", () => {
  const counts = [["2026-11-20", 100], ["2026-11-29", 110], ["2026-12-05", 130], ["2026-12-25", 125]].map(([on, followers]) => ({ on: on as string, followers: followers as number }));
  const dec = growthIn(counts, periodOf("m:2026-12", NOW))!;
  assert.equal(dec.from.on, "2026-11-29");
  assert.equal(dec.change, 15);
  assert.equal(growthIn(counts.slice(2), periodOf("m:2026-12", NOW))!.change, -5);
  assert.equal(growthIn(counts.slice(3), periodOf("m:2026-12", NOW)), null);
  // A month before any were saved.
  assert.equal(growthIn(counts, periodOf("m:2026-10", NOW)), null);
});

test("Instagram shows for Social Media planners, and planners with no type", () => {
  assert.equal(showsInstagram([planner]), true);
  assert.equal(showsInstagram([{ ...planner, type: null }]), true);
  assert.equal(showsInstagram([{ ...planner, type: "Paid Campaign" }, web]), false);
});

test("an axis has round numbers that hold every value", () => {
  assert.deepEqual(axisTicks(1003, 1047), [1000, 1020, 1040, 1060]);
  const flat = axisTicks(500, 500);
  assert.ok(flat[0] <= 500 && flat.at(-1)! >= 500 && flat.length >= 3);
});
