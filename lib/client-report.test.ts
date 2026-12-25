import { test } from "node:test";
import assert from "node:assert/strict";
import {
  axisTicks, buildReport, growthIn, isPeriodId, monthOptions, outPosts, periodOf, reportFacts, requestsFor, showsInstagram, withoutInstagram, workFor,
  type Report, type RPost, type RProject,
} from "./client-report.ts";
import { baselineFor, type DatedPost } from "./post-results.ts";

const NOW = new Date(2026, 11, 25, 12);
const at = (day: number, month = 12) => new Date(2026, month - 1, day, 10).toISOString();
const planner: RProject = { id: "p", name: "Planner", type: "Social Media", delivery: "scheduled", archived: false };
const web: RProject = { id: "w", name: "Site", type: "Web", delivery: "continuous", archived: false };
const post = (o: Partial<RPost> & { id: string }): RPost => ({
  name: o.id, projectId: "p", format: "ig_feed", stage: 5, exception: null, approvedAt: null, scheduledAt: null, dueOn: null, liveAt: null, permalink: null, read: {}, readAt: null, typed: {}, analysis: "", ...o,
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

test("the facts say what's delivered, held to a contract only for a month, waiting and late", () => {
  const work = [
    post({ id: "Out", scheduledAt: at(10) }),
    post({ id: "Late", stage: 4, scheduledAt: at(20) }),
    post({ id: "Soon", stage: 2, scheduledAt: at(28) }),
  ];
  const month = periodOf("m:2026-12", NOW);
  const facts = reportFacts({ report: buildReport([planner], work, month, NOW), period: month, growth: null, contract: 15, now: NOW }).join("\n");
  assert.match(facts, /Delivered: 1, against 0/);
  assert.match(facts, /15 posts a month; 1 have gone out, with the month not over/);
  assert.match(facts, /Past the planned date while waiting: Late, planned for 20 Dec/);
  assert.match(facts, /next 30 days: 1 \(Soon\)/);
  assert.doesNotMatch(facts, /followers/);
  const rolling = periodOf("30", NOW);
  assert.doesNotMatch(reportFacts({ report: buildReport([planner], work, rolling, NOW), period: rolling, growth: null, contract: 15, now: NOW }).join(), /Contract/);
});

test("a report asks Frank once, twice with two posts' figures, and not at all with nothing to write about", () => {
  const p = periodOf("30", NOW);
  const of = (posts: RPost[]) => requestsFor(buildReport([planner, web], posts, p, NOW));
  assert.equal(of([]), 0);
  assert.equal(of([post({ id: "a", stage: 4, scheduledAt: at(27) })]), 1);
  const out = ["a", "b"].map((id) => post({ id, scheduledAt: at(10), typed: { likes: 3 } }));
  assert.equal(of(out.slice(1)), 1);
  assert.equal(of(out), 2);
  assert.ok(isPeriodId("m:2026-12") && isPeriodId("90"));
  assert.ok(!isPeriodId("m:2026-13") && !isPeriodId("7"));
});

test("a kept report draws the same as the page did, and names nothing of other projects", () => {
  const other: RProject = { ...planner, id: "other", name: "Secret Launch" };
  const p = periodOf("30", NOW);
  const posts = [
    post({ id: "out", scheduledAt: at(10), read: { likes: 9 } }),
    post({ id: "before", scheduledAt: new Date(2026, 10, 10).toISOString(), approvedAt: at(1) }),
    post({ id: "waiting", stage: 4, scheduledAt: at(27) }),
    post({ id: "brief", stage: 1 }),
    post({ id: "long-ago", scheduledAt: new Date(2025, 1, 1).toISOString() }),
    ...[1, 2, 3].map((d) => post({ id: `o${d}`, projectId: "other", name: "Secret", scheduledAt: at(d), read: { likes: d }, readAt: at(4), analysis: "Secret" })),
  ];
  const kept = workFor([planner, other], posts, planner.id, p, NOW);
  assert.deepEqual(kept.posts.map((x) => x.id), ["out", "before", "waiting", "o1", "o2", "o3"]);
  assert.ok(!JSON.stringify(kept).includes("Secret"));
  const strip = (r: Report) => [ids(r.delivered), r.deliveredBefore, ids(r.waiting), ids(r.next)];
  assert.deepEqual(strip(buildReport([planner], kept.posts, p, NOW)), strip(buildReport([planner], posts, p, NOW)));
  const likes = (o: DatedPost[]) => baselineFor(o.find((x) => x.id === "out")!, o, "likes")!.average;
  assert.equal(likes(outPosts(kept.projects, kept.posts, NOW)), 2);
  // Every project's: names and all.
  assert.ok(JSON.stringify(workFor([planner, other], posts, "", p, NOW)).includes("Secret Launch"));
});

test("Instagram's figures leave a kept report, and what the team typed stays", () => {
  const posts = [post({ id: "a", read: { likes: 5 }, readAt: at(4), typed: { reach: 80 }, analysis: "5 likes" }), post({ id: "b", analysis: "Ours" })];
  const s = withoutInstagram({ now: at(25), since: at(1), until: at(25), prevSince: at(1), projects: [planner], posts, followers: [{ on: "2026-12-01", followers: 9 }], username: "x", contract: 4, captions: {} });
  assert.deepEqual([s.username, s.followers, s.posts[0].read, s.posts[0].analysis], [null, [], {}, ""]);
  assert.deepEqual([s.posts[0].typed.reach, s.posts[1].analysis, s.contract], [80, "Ours", 4]);
});
