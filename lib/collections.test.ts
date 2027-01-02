import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionMatches, collectionOptions, collectionsToShow } from "./collections.ts";
import { ALL_STATUSES, matchesFilter } from "./post-filters.ts";

const diwali = { id: "d", name: "Diwali 2027" };
const launch = { id: "l", name: "Launch" };
const all = [diwali, launch];

test("typing finds one the client has before adding another", () => {
  assert.deepEqual(collectionMatches(all, ""), { matches: all, add: null });
  assert.deepEqual(collectionMatches(all, "diw"), { matches: [diwali], add: "diw" });
  assert.deepEqual(collectionMatches(all, "  diwali   2027 "), { matches: [diwali], add: null });
  assert.deepEqual(collectionMatches(all, " Summer  Sale "), { matches: [], add: "Summer Sale" });
});

test("a view's collections no longer there filter nothing", () => {
  assert.equal(collectionsToShow(null, all), null);
  assert.deepEqual(collectionsToShow(["gone"], undefined), ["gone"]);
  assert.equal(collectionsToShow(["gone"], all), null);
  assert.deepEqual(collectionsToShow(["gone", "l"], all), ["l"]);
  assert.deepEqual(collectionsToShow(["none"], []), ["none"]);
  // Everything unticked shows nothing, as the other filters do.
  assert.deepEqual(collectionsToShow([], all), []);
});

test("the filter lists the collections on its posts, and any ticked", () => {
  assert.deepEqual(collectionOptions([{ collection: null }, {}], all, null), []);
  assert.deepEqual(collectionOptions([{ collection: launch }, { collection: launch }], all, null).map((o) => o.label), ["No Collection", "Launch"]);
  assert.deepEqual(collectionOptions([{ collection: launch }], all, ["d"]).map((o) => o.label), ["No Collection", "Diwali 2027", "Launch"]);
  // As the client's list has them, the latest used first.
  assert.deepEqual(collectionOptions([{ collection: launch }, { collection: diwali }], [launch, diwali], null).map((o) => o.label), ["No Collection", "Launch", "Diwali 2027"]);
});

test("posts are filtered by collection, one without as none", () => {
  const post = { stage: 2, format: "ig_feed", scheduled_at: "2027-01-05T10:00:00Z" };
  const shows = (collection: typeof diwali | null, collections: string[] | null) => matchesFilter({ ...post, collection }, { statuses: ALL_STATUSES, collections });
  assert.equal(shows(diwali, null), true);
  assert.equal(shows(diwali, ["d"]), true);
  assert.equal(shows(launch, ["d"]), false);
  assert.equal(shows(null, ["d"]), false);
  assert.equal(shows(null, ["none", "d"]), true);
  assert.equal(shows(diwali, []), false);
});
