// Run with: node --experimental-strip-types --test lib/project-type-columns.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { columnsToStore, madeByType, standardColumns, typeColumns } from "./project-type-columns.ts";

const BUILT_IN = ["time", "language", "creative", "type", "status", "postCopy", "lead"];
const HIDDEN = ["lead"];

test("typeColumns — none saved is Frank's own as they come", () => {
  assert.deepEqual(typeColumns(BUILT_IN, HIDDEN, null), { order: BUILT_IN, hidden: ["lead"], labels: {}, added: {} });
  assert.deepEqual(typeColumns(BUILT_IN, HIDDEN, "nonsense"), standardColumns(BUILT_IN, HIDDEN));
  assert.deepEqual(typeColumns(BUILT_IN, HIDDEN, [1, 2]), standardColumns(BUILT_IN, HIDDEN));
});

test("typeColumns — a saved type's order, ticks, names and own columns", () => {
  const stored = {
    order: ["language", "new:1", "creative", "type", "status", "postCopy", "time", "lead"],
    hidden: ["time", "lead"],
    labels: { creative: "Ad Name", postCopy: "Ad Copy" },
    added: { "new:1": { label: "Product", type: "text", options: null } },
  };
  assert.deepEqual(typeColumns(BUILT_IN, HIDDEN, stored), stored);
});

test("typeColumns — a column of Frank's since gone is dropped; one added since follows, unticked", () => {
  const stored = {
    order: ["gone", "creative", "language", "type", "status", "postCopy", "time", "lead"],
    hidden: ["gone", "time"],
    labels: { gone: "Old", creative: "Name" },
    added: {},
  };
  const d = typeColumns([...BUILT_IN, "brandNew"], HIDDEN, stored);
  assert.deepEqual(d.order, ["creative", "language", "type", "status", "postCopy", "time", "lead", "brandNew"]);
  assert.deepEqual(d.hidden, ["time", "brandNew"]);
  assert.deepEqual(d.labels, { creative: "Name" });
});

test("typeColumns — the type's own columns are kept even if missing from its order; bad ones dropped", () => {
  const stored = {
    order: ["creative"],
    added: {
      "new:a": { label: "Product", type: "text", options: null },
      "new:b": { label: "  ", type: "text", options: null },
      other: { label: "Not new", type: "text", options: null },
    },
  };
  const d = typeColumns(BUILT_IN, HIDDEN, stored);
  assert.deepEqual(Object.keys(d.added), ["new:a"]);
  assert.deepEqual(d.order.slice(0, 2), ["creative", "new:a"]);
  // Frank's other columns follow, unticked, as they weren't in its order.
  assert.ok(d.hidden.includes("language"));
});

test("columnsToStore — Frank's own as they come stores nothing; any change is kept", () => {
  assert.equal(columnsToStore(standardColumns(BUILT_IN, HIDDEN), BUILT_IN, HIDDEN), null);
  const renamed = { ...standardColumns(BUILT_IN, HIDDEN), labels: { creative: "Ad Name" } };
  assert.deepEqual(columnsToStore(renamed, BUILT_IN, HIDDEN), renamed);
  const ticked = { ...standardColumns(BUILT_IN, HIDDEN), hidden: [] };
  assert.deepEqual(columnsToStore(ticked, BUILT_IN, HIDDEN), ticked);
});

test("madeByType — a project's column the type gave it, by the key it was made with", () => {
  const added = { "new:1": { label: "Product", type: "text" as const, options: null }, "new:2": { label: "Shoot Notes", type: "long_text" as const, options: null } };
  assert.equal(madeByType("product_m3x9a", added), true);
  assert.equal(madeByType("shoot_notes_m3x9b", added), true);
  assert.equal(madeByType("product_name_m3x9c", added), false);
  assert.equal(madeByType("product_m3x9a", undefined), false);
});
