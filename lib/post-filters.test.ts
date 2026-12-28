// Run with: node --experimental-strip-types --test lib/post-filters.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_STATUSES, NO_FILTER, matchesFilter, parseMonthParam, parseStatusesParam, postMonths, platformOf, STATUS_OPTIONS, statusesParam, statusFilterLabel, statusKey } from "./post-filters.ts";

test("status filter: Idea, then the seven stages, In Production second (phase102), Cancel last (phase255)", () => {
  assert.deepEqual(STATUS_OPTIONS.map((f) => f.value), ["idea", "1", "2", "3", "4", "5", "6", "7"]);
  assert.equal(STATUS_OPTIONS[0].label, "0. Idea");
  assert.equal(STATUS_OPTIONS[2].label, "2. In Production");
  assert.equal(STATUS_OPTIONS.at(-1)!.label, "7. Cancel");
  const dated = { stage: 3, format: "ig_feed", scheduled_at: "2026-10-20T09:00:00Z" };
  assert.equal(matchesFilter(dated, { statuses: ["3"], platform: "all" }), true);
  assert.equal(matchesFilter({ ...dated, stage: 2 }, { statuses: ["3"], platform: "all" }), false);
  // Any combination at once.
  assert.equal(matchesFilter({ ...dated, stage: 2 }, { statuses: ["2", "3"], platform: "all" }), true);
});

test("an Idea is a post with no date yet, whatever its stage underneath", () => {
  const idea = { stage: 3, format: "ig_feed", scheduled_at: null, due_on: null };
  assert.equal(statusKey(idea), "idea");
  assert.equal(statusKey({ ...idea, due_on: "2026-10-30" }), "3");
  assert.equal(matchesFilter(idea, { statuses: ["3"], platform: "all" }), false);
  assert.equal(matchesFilter(idea, { statuses: ["idea"], platform: "all" }), true);
  assert.equal(statusFilterLabel(ALL_STATUSES), "All Statuses");
  assert.equal(statusFilterLabel(["idea"]), "0. Idea");
  assert.equal(statusFilterLabel(["idea", "4"]), "2 Statuses");
});

test("platforms from formats; a post with several matches each", () => {
  assert.equal(platformOf("ig_story"), "meta");
  assert.equal(platformOf("fb_feed"), "meta");
  assert.equal(platformOf("wa_status"), "meta");
  assert.equal(platformOf("li_doc"), "linkedin");
  assert.equal(platformOf("pin"), "pinterest");
  assert.equal(platformOf("yt_short"), "youtube");
  assert.equal(platformOf("em_full"), null);
  const both = { stage: 1, format: "ig_feed", formats: ["ig_feed", "li_image"], scheduled_at: "2026-10-20T09:00:00Z" };
  assert.equal(matchesFilter(both, { statuses: ALL_STATUSES, platform: "meta" }), true);
  assert.equal(matchesFilter(both, { statuses: ALL_STATUSES, platform: "linkedin" }), true);
  assert.equal(matchesFilter(both, { statuses: ALL_STATUSES, platform: "youtube" }), false);
});

test("a post on a status that hides it is left out, unless Show Hidden takes the set away (phase143)", () => {
  const cancelled = { stage: 3, format: "ig_feed", scheduled_at: "2026-11-01T10:00:00Z", status_id: "cancel" };
  const held = { ...cancelled, status_id: "hold" };
  const none = { ...cancelled, status_id: null };
  const hidden = new Set(["cancel"]);
  assert.equal(matchesFilter(cancelled, { statuses: ALL_STATUSES, platform: "all", hidden }), false);
  assert.equal(matchesFilter(held, { statuses: ALL_STATUSES, platform: "all", hidden }), true);
  assert.equal(matchesFilter(none, { statuses: ALL_STATUSES, platform: "all", hidden }), true);
  assert.equal(matchesFilter(cancelled, { statuses: ALL_STATUSES, platform: "all" }), true);
});

test("a shared Table link's statuses: every one is the plain link, the rest round-trip in order", () => {
  assert.equal(statusesParam(ALL_STATUSES), null);
  assert.equal(statusesParam(["1", "4"]), "1,4");
  assert.equal(parseStatusesParam(null), null);
  assert.deepEqual(parseStatusesParam("4,1,nope"), ["1", "4"]);
  assert.deepEqual(parseStatusesParam(""), []);
});

test("a shared Table link's month: a real one opens on its 1st, anything else on today's", () => {
  assert.equal(parseMonthParam("2027-03"), "2027-03-01T00:00:00");
  assert.equal(parseMonthParam(null), null);
  assert.equal(parseMonthParam("2027-13"), null);
  assert.equal(parseMonthParam("March"), null);
});

test("the months a project's posts fall in, counted, in order; Ideas (no date) left out", () => {
  assert.deepEqual(postMonths(["2027-03-15T19:30:00", "2027-01-02", null, "2027-03-01"]), [
    { month: "2027-01", count: 1 },
    { month: "2027-03", count: 2 },
  ]);
});

test("matchesFilter — Video or Static, a Story under both, a post with no format under neither", () => {
  const post = (formats: string[]) => ({ stage: 1, format: formats[0] ?? null, formats, scheduled_at: "2026-12-03T10:00:00" });
  const only = (type: "video" | "static") => ({ ...NO_FILTER, type });
  assert.equal(matchesFilter(post(["ig_reel"]), only("video")), true);
  assert.equal(matchesFilter(post(["ig_reel"]), only("static")), false);
  assert.equal(matchesFilter(post(["ig_carousel"]), only("static")), true);
  assert.equal(matchesFilter(post(["ig_story"]), only("video")), true);
  assert.equal(matchesFilter(post(["ig_story"]), only("static")), true);
  assert.equal(matchesFilter(post(["ig_feed", "ig_reel"]), only("video")), true);
  assert.equal(matchesFilter(post([]), only("video")), false);
  assert.equal(matchesFilter(post([]), { ...NO_FILTER, type: "all" }), true);
});

test("matchesFilter — with or without artwork and copy; every post until it's known which have them", () => {
  const post = (id: string) => ({ id, stage: 1, format: "ig_feed", formats: ["ig_feed"], scheduled_at: "2026-12-03T10:00:00" });
  const withCreative = new Set(["a"]);
  const withCopy = new Set(["a", "b"]);
  const f = (creative: "all" | "yes" | "no", copy: "all" | "yes" | "no") => ({ ...NO_FILTER, creative, copy, withCreative, withCopy });
  assert.equal(matchesFilter(post("a"), f("yes", "all")), true);
  assert.equal(matchesFilter(post("b"), f("yes", "all")), false);
  assert.equal(matchesFilter(post("b"), f("no", "yes")), true);
  assert.equal(matchesFilter(post("c"), f("no", "no")), true);
  assert.equal(matchesFilter(post("a"), f("no", "all")), false);
  assert.equal(matchesFilter(post("c"), { ...NO_FILTER, creative: "yes" }), true);
});
