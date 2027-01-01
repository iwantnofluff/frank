// Run with: node --experimental-strip-types --test lib/table-sort.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pressed, sortOf, sortPosts } from "./table-sort.ts";

const statuses = [
  { id: "s2a", stage: 2, label: "In Progress (Content)" },
  { id: "s2b", stage: 2, label: "In Progress (Creative)" },
  { id: "s4a", stage: 4, label: "Client Review" },
];
// In date order, as the table has them.
const items = [
  { c: { name: "Bento vs tiffin", stage: 4, status_id: "s4a" } },
  { c: { name: "post 10", stage: 2, status_id: "s2b" } },
  { c: { name: "Ghar Waapsi", stage: 2, status_id: "s2a" } },
  { c: { name: "post 9", stage: 2, status_id: null } },
  { c: { name: "Approved one", stage: 5, status_id: null } },
];
const names = (xs: typeof items) => xs.map((x) => x.c.name);

test("by date: as they come, or the other way round", () => {
  assert.deepEqual(names(sortPosts(items, { key: "date", dir: "asc" }, statuses)), names(items));
  assert.deepEqual(names(sortPosts(items, { key: "date", dir: "desc" }, statuses)), names(items).reverse());
});

test("by name: A to Z, numbers in order, either way round", () => {
  assert.deepEqual(names(sortPosts(items, { key: "name", dir: "asc" }, statuses)), ["Approved one", "Bento vs tiffin", "Ghar Waapsi", "post 9", "post 10"]);
  assert.deepEqual(names(sortPosts(items, { key: "name", dir: "desc" }, statuses)), ["post 10", "post 9", "Ghar Waapsi", "Bento vs tiffin", "Approved one"]);
});

test("by status: stage, then its statuses in order, none first in its stage", () => {
  assert.deepEqual(names(sortPosts(items, { key: "status", dir: "asc" }, statuses)), ["post 9", "Ghar Waapsi", "post 10", "Bento vs tiffin", "Approved one"]);
  assert.deepEqual(names(sortPosts(items, { key: "status", dir: "desc" }, statuses))[0], "Approved one");
});

test("a saved view's sort, else the default", () => {
  assert.deepEqual(sortOf(undefined), { key: "date", dir: "asc" });
  assert.deepEqual(sortOf({ key: "status", dir: "desc" }), { key: "status", dir: "desc" });
  assert.deepEqual(sortOf({ key: "nonsense" }), { key: "date", dir: "asc" });
});

test("by feedback: the latest open comment's date, none open last either way", () => {
  const posts = ["none", "older", "done", "newer"].map((id) => ({ c: { id, name: id, stage: 2, status_id: null } }));
  const at = (createdAt: string) => ({ latest: { createdAt } });
  const clientFeedback = { older: at("2026-12-01T09:00:00+00:00"), newer: at("2026-12-20T09:00:00.5+00:00"), done: { latest: null } };
  const order = (dir: "asc" | "desc") => sortPosts(posts, { key: "clientFeedback", dir }, statuses, { clientFeedback }).map((x) => x.c.id);
  assert.deepEqual(order("desc"), ["newer", "older", "none", "done"]);
  assert.deepEqual(order("asc"), ["older", "newer", "none", "done"]);
});

test("a heading pressed: feedback newest first, the rest from the top, then turned round", () => {
  const byDate = { key: "date", dir: "asc" } as const;
  assert.deepEqual(pressed(byDate, "clientFeedback"), { key: "clientFeedback", dir: "desc" });
  assert.deepEqual(pressed({ key: "clientFeedback", dir: "desc" }, "clientFeedback"), { key: "clientFeedback", dir: "asc" });
  assert.deepEqual(pressed(byDate, "name"), { key: "name", dir: "asc" });
});
