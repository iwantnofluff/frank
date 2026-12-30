// Run with: node --experimental-strip-types --test lib/project-type-columns.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { allColumns, columnHint, columnMaker, columnsWithoutField, withFieldsOnly, hiddenWithOptIn, madeByType, OPT_IN_COLUMNS, projectColumns, projectStart, typeColumns, typeFormatCategories, typeWorkflow } from "./project-type-columns.ts";

const BUILT_IN = ["time", "language", "creative", "type", "status", "postCopy", "lead"];

test("typeColumns — none saved is every one of Frank's columns, none taken out", () => {
  assert.deepEqual(typeColumns(BUILT_IN, null), { order: BUILT_IN, labels: {}, added: {}, removed: [] });
  assert.deepEqual(typeColumns(BUILT_IN, "nonsense"), allColumns(BUILT_IN));
  assert.deepEqual(typeColumns(BUILT_IN, [1, 2]), allColumns(BUILT_IN));
});

test("typeColumns — a saved type's order, names, own columns and Frank's taken out", () => {
  const stored = {
    order: ["language", "new:1", "creative", "type", "status", "postCopy"],
    labels: { creative: "Ad Name" },
    added: { "new:1": { label: "Product", type: "text", options: null } },
    removed: ["time", "lead"],
  };
  assert.deepEqual(typeColumns(BUILT_IN, stored), stored);
});

test("typeColumns — Frank's since gone is dropped; one added since joins at the end; old ticks are ignored", () => {
  const stored = {
    order: ["gone", "creative", "language", "type", "status", "postCopy", "lead"],
    hidden: ["lead"],
    labels: { gone: "Old", creative: "Name" },
    removed: ["time", "gone"],
  };
  const t = typeColumns([...BUILT_IN, "brandNew"], stored);
  assert.deepEqual(t.order, ["creative", "language", "type", "status", "postCopy", "lead", "brandNew"]);
  assert.deepEqual(t.removed, ["time"]);
  assert.deepEqual(t.labels, { creative: "Name" });
  assert.equal("hidden" in t, false);
});

test("typeColumns — Live Date is only a type's if it lists it; elsewhere it's taken out, to add back", () => {
  assert.equal(OPT_IN_COLUMNS[0], "liveDate");
  assert.ok(OPT_IN_COLUMNS.includes("captionA") && OPT_IN_COLUMNS.includes("headlineE"));
  const withLive = ["liveDate", ...BUILT_IN];
  // None saved: every column but Live Date, which is taken out.
  assert.deepEqual(typeColumns(withLive, null), { order: BUILT_IN, labels: {}, added: {}, removed: ["liveDate"] });
  // Saved before it existed: taken out, not added at the end.
  const older = typeColumns(withLive, { order: ["creative", "language"], labels: {}, added: {}, removed: [] });
  assert.equal(older.order.includes("liveDate"), false);
  assert.deepEqual(older.removed, ["liveDate"]);
  // Listed (Paid Campaign): kept where it is.
  const paid = typeColumns(withLive, { order: ["liveDate", "language", "creative"], labels: {}, added: {}, removed: [] });
  assert.equal(paid.order[0], "liveDate");
  assert.equal(paid.removed.includes("liveDate"), false);
  // A new project of a type without it gets it saved unticked, for its table's Columns.
  const start = projectColumns(projectStart(older), older.removed);
  assert.equal(start.hidden.includes("liveDate"), true);
});

test("typeColumns — its own columns are kept even if missing from its order; bad ones dropped", () => {
  const stored = {
    order: ["creative"],
    added: {
      "new:a": { label: "Product", type: "text", options: null },
      "new:b": { label: "  ", type: "text", options: null },
      other: { label: "Not new", type: "text", options: null },
    },
  };
  const t = typeColumns(BUILT_IN, stored);
  assert.deepEqual(Object.keys(t.added), ["new:a"]);
  assert.deepEqual(t.order.slice(0, 2), ["creative", "new:a"]);
});

test("a new project starts with every one of the type's columns ticked, Frank's taken out saved unticked at the end", () => {
  const type = typeColumns(BUILT_IN, { order: ["creative", "new:1", "status"], added: { "new:1": { label: "Product", type: "text", options: null } }, removed: ["time", "language", "type", "postCopy", "lead"] });
  const start = projectStart(type);
  assert.deepEqual(start.order, ["creative", "new:1", "status"]);
  assert.deepEqual(start.hidden, []);
  const unticked = { ...start, hidden: ["status"] };
  const saved = projectColumns(unticked, type.removed);
  assert.deepEqual(saved.order, ["creative", "new:1", "status", "time", "language", "type", "postCopy", "lead"]);
  assert.deepEqual(saved.hidden, ["status", "time", "language", "type", "postCopy", "lead"]);
});

test("madeByType — a project's column the type gave it, by the key it was made with", () => {
  const added = { "new:1": { label: "Product", type: "text" as const, options: null }, "new:2": { label: "Shoot Notes", type: "long_text" as const, options: null } };
  assert.equal(madeByType("product_m3x9a", added), true);
  assert.equal(madeByType("shoot_notes_m3x9b", added), true);
  assert.equal(madeByType("product_name_m3x9c", added), false);
  assert.equal(madeByType("product_m3x9a", undefined), false);
});

test("a type's format categories (Paid Campaign's ads alone): read, kept through its columns, else every one", () => {
  const stored = { order: ["creative"], labels: {}, added: {}, removed: [], formatCategories: ["Performance marketing"] };
  assert.deepEqual(typeFormatCategories(stored), ["Performance marketing"]);
  assert.deepEqual(typeColumns(BUILT_IN, stored).formatCategories, ["Performance marketing"]);
  assert.equal(typeFormatCategories({ order: [] }), null);
  assert.equal(typeFormatCategories(null), null);
  assert.equal(typeFormatCategories({ formatCategories: [] }), null);
  assert.equal("formatCategories" in typeColumns(BUILT_IN, null), false);
});

// A type's workflow (decided directly, 19 Dec 2026): Review only when saved
// as such, kept through a read, and anything else reads as Create.
test("typeWorkflow — review when saved so, create otherwise, kept by typeColumns", () => {
  assert.equal(typeWorkflow(null), "create");
  assert.equal(typeWorkflow({ workflow: "review" }), "review");
  assert.equal(typeWorkflow({ workflow: "nonsense" }), "create");
  assert.equal(typeColumns(BUILT_IN, { order: BUILT_IN, workflow: "review" }).workflow, "review");
  assert.equal("workflow" in typeColumns(BUILT_IN, { order: BUILT_IN, workflow: "create" }), false);
});

test("a type's column keeps the words under its name, and its projects' columns show them", () => {
  const t = typeColumns(BUILT_IN, { order: ["new:link"], added: { "new:link": { label: "Link", type: "text", options: null, hint: " Live or Staging " } } });
  assert.equal(t.added["new:link"].hint, "Live or Staging");
  assert.equal(columnHint("link_1a2b3c4d", t.added), "Live or Staging");
  assert.equal(columnHint("product_1a2b3c4d", t.added), "");
  assert.equal(columnHint("link_1a2b3c4d", undefined), "");
});

test("a column a project hasn't chosen is hidden until it's in its saved order", () => {
  const keys = ["artwork", "finalAsset", "finalThumbnail"];
  assert.deepEqual(hiddenWithOptIn(["artwork"], null, keys), ["artwork", "finalAsset", "finalThumbnail"]);
  assert.deepEqual(hiddenWithOptIn([], ["artwork", "finalAsset"], keys), ["finalThumbnail"]);
  // Ones the table hasn't got don't come into it (Live Date in a Project).
  assert.equal(hiddenWithOptIn([], [], keys).includes("liveDate"), false);
});

test("a Review type isn't offered a column its posts have no field for; a Create type is offered them all", () => {
  const web = { workflow: "review", formatCategories: ["Web and print", "General"] };
  assert.deepEqual([...columnsWithoutField(web)].sort(), ["altText", "finalThumbnail", "imageOnText", "slides", "thumbnailText", "voiceover"]);
  // A post already in a format with one brings it back.
  assert.equal(columnsWithoutField(web, ["ig_carousel"]).has("slides"), false);
  assert.equal(columnsWithoutField(web, ["general_set"]).has("slides"), false);
  assert.equal(columnsWithoutField(web, ["ig_feed"]).has("altText"), false);
  // Social formats don't bring Print and Events its Copy until a post is in one.
  const print = { workflow: "review", formatCategories: ["Web and print", "Social — organic", "General"] };
  assert.equal(columnsWithoutField(print).has("slides"), true);
  assert.equal(columnsWithoutField(print).has("altText"), true);
  assert.equal(columnsWithoutField(print, ["ig_carousel"]).has("slides"), false);
  assert.equal(columnsWithoutField(print, ["ig_carousel"]).has("altText"), false);
  assert.equal(columnsWithoutField({ formatCategories: ["Amazon"] }).size, 0);
  assert.equal(columnsWithoutField(null).size, 0);
  const t = withFieldsOnly({ order: ["creative", "imageOnText", "status"], labels: {}, added: {}, removed: ["copy"], workflow: "review" });
  assert.deepEqual(t.order, ["creative", "status"]);
  assert.deepEqual(t.removed, ["copy", "imageOnText"]);
});

test("columnMaker — its type's column is the type's, or whoever added it there; any other, whoever added it", () => {
  const added = { "new:1": { label: "Product", type: "text" as const, options: null }, "new:2": { label: "TG", type: "text" as const, options: null, by: "asha" } };
  assert.deepEqual(columnMaker({ key: "product_m3x9a", created_by: "ravi" }, added), { id: null, otherwise: "Project Type" });
  assert.deepEqual(columnMaker({ key: "tg_m3x9a", created_by: "ravi" }, added), { id: "asha", otherwise: "Project Type" });
  assert.deepEqual(columnMaker({ key: "edition_m3x9a", created_by: "ravi" }, added), { id: "ravi", otherwise: "Not recorded" });
  assert.deepEqual(columnMaker({ key: "edition_m3x9a", created_by: null }, undefined), { id: null, otherwise: "Not recorded" });
});
