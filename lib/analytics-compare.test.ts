// Run with: node --experimental-strip-types --test lib/analytics-compare.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { verdict } from "./analytics-compare.ts";

test("a pick is better, worse or about the same as everyone's", () => {
  // Days to approve: fewer is better.
  assert.equal(verdict(4, 6, "lower"), "better");
  assert.equal(verdict(8, 6, "lower"), "worse");
  // Within 5% is the same.
  assert.equal(verdict(6.2, 6, "lower"), "same");
  // A share approved first time: more is better.
  assert.equal(verdict(0.8, 0.5, "higher"), "better");
  assert.equal(verdict(0.3, 0.5, "higher"), "worse");
  // Nothing to compare.
  assert.equal(verdict(null, 6, "lower"), null);
  assert.equal(verdict(4, null, "lower"), null);
  assert.equal(verdict(0, 0, "higher"), "same");
});
