// Run with: node --experimental-strip-types --test lib/table-sort.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { sortOf, sortPosts } from "./table-sort.ts";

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
