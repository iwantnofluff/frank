// Run with: node --experimental-strip-types --test lib/project-health.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { APost } from "./analytics.ts";
import { dueAt, partScore, plannedIn, projectHealth, toneOf } from "./project-health.ts";

const d = (day: number) => new Date(Date.UTC(2026, 11, day, 12)).toISOString();
const post = (id: string, projectId: string, over: Partial<APost> = {}): APost => ({
  id, name: id, projectId, clientId: "c", formats: ["ig_feed"], personId: null,
  stage: 5, createdAt: d(1), approvedAt: d(5), scheduledAt: d(10), ...over,
});

test("a part scores 75 at the workspace's figure, more for better, less for worse", () => {
  assert.equal(partScore(0.8, 0.8, "higher", "share"), 75);
  assert.equal(partScore(1, 0.8, "higher", "share"), 88);
  assert.equal(partScore(0.4, 0.8, "higher", "share"), 50);
  // Fewer comments per post is better.
  assert.equal(partScore(0.5, 1, "lower", "perPost"), 100);
  assert.equal(partScore(2, 1, "lower", "perPost"), 25);
  // A near-zero average doesn't swing it: measured against 0.5 per post.
  assert.equal(partScore(0.1, 0, "lower", "perPost"), 65);
  assert.equal(partScore(null, 1, "lower", "perPost"), null);
  assert.equal(toneOf(80), "good");
  assert.equal(toneOf(60), "fair");
  assert.equal(toneOf(40), "poor");
});

test("Other Content is due at the end of its due date", () => {
  assert.equal(dueAt(post("a", "p", { scheduledAt: null, dueOn: "2026-12-10" })), new Date("2026-12-10T23:59:59").toISOString());
  assert.equal(dueAt(post("a", "p", { scheduledAt: null, dueOn: null })), null);
});

test("a post at midnight on the 1st is that month's, however its time is written", () => {
  const nov = new Date(Date.UTC(2026, 10, 1));
  const dec = new Date(Date.UTC(2026, 11, 1));
  const jan = new Date(Date.UTC(2027, 0, 1));
  const p = post("a", "p", { scheduledAt: "2026-12-01T00:00:00+00:00" });
  assert.equal(plannedIn(p, dec, jan), true);
  assert.equal(plannedIn(p, nov, dec), false);
  assert.equal(plannedIn(post("b", "p", { scheduledAt: null, dueOn: null }), dec, jan), false);
});

test("on time: of the month's posts due by now, those approved by their date", () => {
  const posts = [
    post("a", "p"),
    // Approved after its date.
    post("b", "p", { approvedAt: d(12) }),
    // Not approved, past its date.
    post("c", "p", { stage: 3, approvedAt: null }),
    // Not due yet: not counted.
    post("d", "p", { stage: 3, approvedAt: null, scheduledAt: d(28) }),
    // Another project's, all on time.
    post("e", "q"),
    post("f", "q"),
  ];
  const h = projectHealth("p", posts, [], [], [], new Date(Date.UTC(2026, 11, 1)), new Date(Date.UTC(2027, 0, 1)), new Date(d(20)));
  assert.equal(h.planned, 4);
  assert.equal(h.due, 3);
  assert.equal(h.onTime, 1);
  const onTime = h.parts.find((p) => p.key === "onTime")!;
  assert.equal(onTime.mine, 1 / 3);
  // The workspace: 3 of 5 due on time.
  assert.equal(onTime.average, 3 / 5);
  assert.ok(onTime.score! < 75);
  assert.equal(h.tone, toneOf(h.score));
});
