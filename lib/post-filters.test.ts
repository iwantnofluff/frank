// Run with: node --experimental-strip-types --test lib/post-filters.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_STATUSES, pickedLabel, PLATFORM_OPTIONS, platformsOf, savedPlatforms, savedShapes, shapeOf, SHAPE_OPTIONS, greyedPlatforms, greyedShapes, hasNamedShape, togglePicked, NO_FILTER, matchesFilter, parseMonthParam, parseStatusesParam, postMonths, STATUS_OPTIONS, statusesParam, statusFilterLabel, statusKey } from "./post-filters.ts";
import { FORMATS, formatsFor } from "./formats.ts";

test("status filter: Idea, then the seven stages, In Production second (phase102), Cancel last (phase255)", () => {
  assert.deepEqual(STATUS_OPTIONS.map((f) => f.value), ["idea", "1", "2", "3", "4", "5", "6", "7"]);
  assert.equal(STATUS_OPTIONS[0].label, "0. Idea");
  assert.equal(STATUS_OPTIONS[2].label, "2. In Production");
  assert.equal(STATUS_OPTIONS.at(-1)!.label, "7. Cancel");
  const dated = { stage: 3, format: "ig_feed", scheduled_at: "2026-10-20T09:00:00Z" };
  assert.equal(matchesFilter(dated, { statuses: ["3"] }), true);
  assert.equal(matchesFilter({ ...dated, stage: 2 }, { statuses: ["3"] }), false);
  // Any combination at once.
  assert.equal(matchesFilter({ ...dated, stage: 2 }, { statuses: ["2", "3"] }), true);
});

test("an Idea is a post with no date yet, whatever its stage underneath", () => {
  const idea = { stage: 3, format: "ig_feed", scheduled_at: null, due_on: null };
  assert.equal(statusKey(idea), "idea");
  assert.equal(statusKey({ ...idea, due_on: "2026-10-30" }), "3");
  assert.equal(matchesFilter(idea, { statuses: ["3"] }), false);
  assert.equal(matchesFilter(idea, { statuses: ["idea"] }), true);
  assert.equal(statusFilterLabel(ALL_STATUSES), "All Statuses");
  assert.equal(statusFilterLabel(["idea"]), "0. Idea");
  assert.equal(statusFilterLabel(["idea", "4"]), "2 Statuses");
});

test("platforms from formats; a post with several matches each, a Meta ad Instagram and Facebook", () => {
  assert.deepEqual(platformsOf("ig_story"), ["instagram"]);
  assert.deepEqual(platformsOf("fb_feed"), ["facebook"]);
  assert.deepEqual(platformsOf("meta_feed"), ["instagram", "facebook"]);
  assert.deepEqual(platformsOf("wa_status"), ["whatsapp"]);
  assert.deepEqual(platformsOf("li_doc"), ["linkedin"]);
  assert.deepEqual(platformsOf("pin"), ["pinterest"]);
  assert.deepEqual(platformsOf("yt_short"), ["youtube"]);
  assert.deepEqual(platformsOf("g_rsa"), ["google"]);
  assert.deepEqual(platformsOf("em_full"), ["other"]);
  const both = { stage: 1, format: "ig_feed", formats: ["ig_feed", "li_image"], scheduled_at: "2026-10-20T09:00:00Z" };
  assert.equal(matchesFilter(both, { ...NO_FILTER, platforms: ["instagram"] }), true);
  assert.equal(matchesFilter(both, { ...NO_FILTER, platforms: ["facebook", "linkedin"] }), true);
  assert.equal(matchesFilter(both, { ...NO_FILTER, platforms: ["facebook", "youtube"] }), false);
  assert.equal(matchesFilter(both, { ...NO_FILTER, platforms: [] }), false);
  assert.equal(matchesFilter({ ...both, format: "em_full", formats: ["em_full"] }, { ...NO_FILTER, platforms: null }), true);
});

test("ticking: unticked from All leaves the rest, every one ticked is All again; what the button says", () => {
  const options = PLATFORM_OPTIONS.filter((o) => ["instagram", "facebook", "linkedin"].includes(o.value));
  const two = togglePicked(options, null, "facebook");
  assert.deepEqual(two, ["instagram", "linkedin"]);
  assert.equal(togglePicked(options, two, "facebook"), null);
  assert.deepEqual(togglePicked(options, [], "linkedin"), ["linkedin"]);
  assert.equal(pickedLabel("Platform", options, null), "All Platforms");
  assert.equal(pickedLabel("Platform", options, two), "2 Platforms");
  assert.equal(pickedLabel("Platform", options, ["linkedin"]), "LinkedIn");
  assert.equal(pickedLabel("Platform", options, []), "No Platforms");
});

test("Platform and Format grey each other: what nothing ticked in the other list goes with", () => {
  assert.deepEqual(greyedShapes(null), []);
  assert.deepEqual(greyedPlatforms(null), []);
  const but = <T extends { value: string }>(all: readonly T[], ...off: string[]) => all.map((o) => o.value as T["value"]).filter((v) => !off.includes(v));
  assert.deepEqual(greyedShapes(but(PLATFORM_OPTIONS, "youtube")), ["video", "thumbnail"]);
  assert.deepEqual(greyedShapes(but(PLATFORM_OPTIONS, "instagram")), []);
  assert.deepEqual(greyedShapes(["linkedin"]), ["reel", "story", "video", "thumbnail", "other"]);
  assert.deepEqual(greyedPlatforms(but(SHAPE_OPTIONS, "story")), ["whatsapp"]);
  assert.deepEqual(greyedPlatforms(but(SHAPE_OPTIONS, "post")), ["pinterest"]);
  assert.deepEqual(greyedPlatforms(["reel"]), ["linkedin", "pinterest", "whatsapp", "google", "other"]);
  assert.equal(greyedPlatforms([]).length, PLATFORM_OPTIONS.length);
  // The count is of what can show.
  assert.equal(pickedLabel("Format", SHAPE_OPTIONS, but(SHAPE_OPTIONS, "post"), ["video", "thumbnail"]), "5 Formats");
  assert.equal(pickedLabel("Format", SHAPE_OPTIONS, ["story"], ["story"]), "No Formats");
});

test("a saved view's platforms and formats, one saved with Meta being its three", () => {
  assert.equal(savedPlatforms(undefined), null);
  assert.equal(savedPlatforms({}), null);
  assert.deepEqual(savedPlatforms({ platform: "meta" }), ["instagram", "facebook", "whatsapp"]);
  assert.deepEqual(savedPlatforms({ platform: "linkedin" }), ["linkedin"]);
  assert.deepEqual(savedPlatforms({ platforms: ["youtube", "instagram", "nope"] }), ["instagram", "youtube"]);
  assert.deepEqual(savedShapes({ formats: ["story", "reel"] }), ["reel", "story"]);
  assert.equal(savedShapes({}), null);
});

test("a post on a status that hides it is left out, unless Show Hidden takes the set away (phase143)", () => {
  const cancelled = { stage: 3, format: "ig_feed", scheduled_at: "2026-11-01T10:00:00Z", status_id: "cancel" };
  const held = { ...cancelled, status_id: "hold" };
  const none = { ...cancelled, status_id: null };
  const hidden = new Set(["cancel"]);
  assert.equal(matchesFilter(cancelled, { statuses: ALL_STATUSES, hidden }), false);
  assert.equal(matchesFilter(held, { statuses: ALL_STATUSES, hidden }), true);
  assert.equal(matchesFilter(none, { statuses: ALL_STATUSES, hidden }), true);
  assert.equal(matchesFilter(cancelled, { statuses: ALL_STATUSES }), true);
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

test("every format a planner offers has a platform and a format of its own, Other being Other Creative", () => {
  const other = formatsFor("scheduled").filter((f) => shapeOf(f.id) === "other" || platformsOf(f.id).includes("other")).map((f) => f.id);
  assert.deepEqual(other, ["general", "general_set"]);
  const offered = formatsFor("scheduled").map((f) => f.id);
  assert.deepEqual(PLATFORM_OPTIONS.filter((o) => !offered.some((id) => platformsOf(id).includes(o.value))), []);
  assert.deepEqual(SHAPE_OPTIONS.filter((o) => !offered.some((id) => shapeOf(id) === o.value)), []);
  assert.deepEqual(FORMATS.filter((f) => f.category === "Performance marketing" && shapeOf(f.id) !== "ad"), []);
  assert.equal(shapeOf("ig_series_mixed"), "story");
  assert.equal(shapeOf("yt_short"), "reel");
  assert.equal(shapeOf("li_doc"), "carousel");
  assert.equal(shapeOf("pin_model_video"), "post");
});

test("Format, Platform and Media are asked of the same format", () => {
  const p = { stage: 1, format: "li_image", formats: ["li_image", "ig_story_video"], scheduled_at: "2026-12-03T10:00:00Z" };
  assert.equal(matchesFilter(p, { ...NO_FILTER, formats: ["story"] }), true);
  assert.equal(matchesFilter(p, { ...NO_FILTER, formats: ["post"] }), true);
  assert.equal(matchesFilter(p, { ...NO_FILTER, formats: ["reel"] }), false);
  assert.equal(matchesFilter(p, { ...NO_FILTER, platforms: ["instagram"], type: "video", formats: ["story"] }), true);
  assert.equal(matchesFilter(p, { ...NO_FILTER, platforms: ["linkedin"], formats: ["story"] }), false);
  assert.equal(matchesFilter(p, { ...NO_FILTER, type: "video", formats: ["post"] }), false);
  assert.equal(matchesFilter(p, { ...NO_FILTER, formats: ["reel", "story"] }), true);
  // No format yet: Other, and neither Video nor Static.
  const bare = { stage: 1, format: null, formats: [], scheduled_at: "2026-12-03T10:00:00Z" };
  assert.equal(matchesFilter(bare, { ...NO_FILTER, platforms: ["other"], formats: ["other"] }), true);
  assert.equal(matchesFilter(bare, { ...NO_FILTER, formats: ["post"] }), false);
  assert.equal(matchesFilter(bare, { ...NO_FILTER, type: "static" }), false);
  assert.equal(hasNamedShape([p]), true);
  assert.equal(hasNamedShape([{ format: "lp" }, bare]), false);
});
