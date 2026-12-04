// Run with: node --experimental-strip-types --test lib/paid-campaign-columns.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PRINCIPLES, paidCampaignColumns, paidFieldPosition } from "./paid-campaign-columns.ts";

const PLANNER = ["time", "language", "creative", "type", "slides", "status", "postCopy", "imageOnText", "artwork", "concept", "voiceover", "notes", "approach", "internalFeedback", "clientFeedback", "altText", "lead"];

test("paidCampaignColumns — the planner's columns in the asked order, the rest after and unticked", () => {
  const p = paidCampaignColumns(PLANNER);
  assert.deepEqual(p.order, [
    "language", "new:product", "creative", "new:principles", "new:tg", "new:objective", "new:funnel", "type", "status", "new:headline",
    "postCopy", "imageOnText", "artwork", "concept", "voiceover", "notes", "approach",
    "time", "slides", "internalFeedback", "clientFeedback", "altText", "lead",
  ]);
  assert.deepEqual(p.hidden, ["time", "slides", "internalFeedback", "clientFeedback", "altText", "lead"]);
  assert.deepEqual(p.labels, { creative: "Ad Name", postCopy: "Ad Copy" });
});

test("paidCampaignColumns — its own columns, typed, the dropdowns with their choices", () => {
  const { added } = paidCampaignColumns(PLANNER);
  assert.deepEqual(
    Object.entries(added).map(([k, c]) => [k, c.label, c.type]),
    [
      ["new:product", "Product", "text"],
      ["new:principles", "Principles", "dropdown"],
      ["new:tg", "TG", "long_text"],
      ["new:objective", "Objective", "dropdown"],
      ["new:funnel", "Funnel", "dropdown"],
      ["new:headline", "Headline", "text"],
    ],
  );
  assert.equal(added["new:principles"].options!.length, 19);
  assert.equal(PRINCIPLES.length, 19);
  assert.deepEqual(added["new:principles"].options![1], { value: "commitment_and_consistency", label: "Commitment and Consistency" });
  assert.deepEqual(added["new:objective"].options!.map((o) => o.label), ["Sales", "Awareness", "Retargeting", "Engagement"]);
  assert.deepEqual(added["new:funnel"].options!.map((o) => o.label), ["Top", "Middle", "Bottom"]);
});

test("paidCampaignColumns — a column Frank adds later follows, unticked", () => {
  const p = paidCampaignColumns([...PLANNER, "brandNew"]);
  assert.equal(p.order[p.order.length - 1], "brandNew");
  assert.ok(p.hidden.includes("brandNew"));
});

test("paidFieldPosition — the planner's own fields by their made key, in order; any other column -1", () => {
  assert.equal(paidFieldPosition("product_m3x9a"), 0);
  assert.equal(paidFieldPosition("principles_m3x9b"), 1);
  assert.equal(paidFieldPosition("tg_m3x9c"), 2);
  assert.equal(paidFieldPosition("headline_m3x9f"), 5);
  assert.equal(paidFieldPosition("shoot_notes_m3x9g"), -1);
  assert.equal(paidFieldPosition("product_name_m3x9h"), -1);
});
