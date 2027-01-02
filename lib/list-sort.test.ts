import { test } from "node:test";
import assert from "node:assert/strict";
import { LIST_SORT, listSortOf, sortList } from "./list-sort.ts";

const items = [
  { name: "Beta", created_at: "2026-01-02", at: "2026-03-01" },
  { name: "Alpha", created_at: "2026-01-03", at: "2026-02-01" },
  { name: "Gamma", created_at: "2026-01-01", at: "2026-03-01" },
];
const order = (key: "latest" | "name" | "added", dir: "asc" | "desc") => sortList(items, { key, dir }, (i) => i.at).map((i) => i.name);

test("each order runs either way round, the same moment A to Z", () => {
  assert.deepEqual(order("latest", "desc"), ["Beta", "Gamma", "Alpha"]);
  assert.deepEqual(order("latest", "asc"), ["Alpha", "Beta", "Gamma"]);
  assert.deepEqual(order("name", "asc"), ["Alpha", "Beta", "Gamma"]);
  assert.deepEqual(order("name", "desc"), ["Gamma", "Beta", "Alpha"]);
  assert.deepEqual(order("added", "desc"), ["Alpha", "Beta", "Gamma"]);
  assert.deepEqual(order("added", "asc"), ["Gamma", "Beta", "Alpha"]);
});

test("a choice from before keeps its order, and anything unknown is the usual", () => {
  assert.deepEqual(listSortOf("name"), { key: "name", dir: "asc" });
  assert.deepEqual(listSortOf("added"), { key: "added", dir: "desc" });
  assert.deepEqual(listSortOf({ key: "latest", dir: "asc" }), { key: "latest", dir: "asc" });
  for (const odd of ["deadline", null, undefined, {}]) assert.deepEqual(listSortOf(odd), LIST_SORT);
});
