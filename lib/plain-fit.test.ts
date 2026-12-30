// Run with: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { plainFit } from "./plain-fit.ts";

test("work on its own is drawn whole, as large as fits", () => {
  assert.deepEqual(plainFit({ ratio: 2, w: 800, h: 600, longW: 700 }), { w: 800, long: false });
  assert.deepEqual(plainFit({ ratio: 0.8, w: 800, h: 600, longW: 700 }), { w: 480, long: false });
});

test("a long piece keeps a width that reads and scrolls; an email is never wider than 600", () => {
  assert.deepEqual(plainFit({ ratio: 0.2, w: 900, h: 600, longW: 700 }), { w: 700, long: true });
  assert.deepEqual(plainFit({ ratio: 0.25, w: 900, h: 600, email: true, longW: 600 }), { w: 600, long: true });
  assert.deepEqual(plainFit({ ratio: 3, w: 900, h: 600, email: true, longW: 600 }), { w: 600, long: false });
  assert.deepEqual(plainFit({ ratio: 0.2, w: 400, h: 600, longW: 700 }), { w: 400, long: true });
});
