// Run with: node --experimental-strip-types --test lib/concept-gate.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CONCEPT_REQUIRED_SECTIONS, conceptGateMissing } from "./concept-gate.ts";
import { conceptsAllowed } from "./plans.ts";

test("the gate names each required area with nothing written; a Pending note doesn't count, a link does", () => {
  assert.deepEqual(conceptGateMissing([]), [...CONCEPT_REQUIRED_SECTIONS]);
  const written = CONCEPT_REQUIRED_SECTIONS.map((section) => ({ section, kind: "text", body: "Written." }));
  assert.deepEqual(conceptGateMissing(written), []);
  const audiencePending = written.map((e) => (e.section === "audience" ? { ...e, body: "Pending" } : e));
  assert.deepEqual(conceptGateMissing(audiencePending), ["audience"]);
  const presenceLink = written.map((e) => (e.section === "online_presence" ? { section: e.section, kind: "link", body: null } : e));
  assert.deepEqual(conceptGateMissing(presenceLink), []);
});

test("the generator is on Agency and Enterprise only", () => {
  assert.deepEqual(["free", "starter", "growth", "agency", "enterprise"].map(conceptsAllowed), [false, false, false, true, true]);
});
