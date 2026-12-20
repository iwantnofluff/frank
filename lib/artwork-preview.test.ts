// Run with: node --experimental-strip-types --test lib/artwork-preview.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { pathsToRemove } from "./artwork-preview.ts";

test("a removal frees an original and every copy, but keeps a kept image's 400px copy", () => {
  assert.deepEqual(pathsToRemove(["a/b/one.png", "original:a/b/two.png"]), [
    "a/b/one.png",
    "a/b/one.png.preview",
    "a/b/one.png.thumb",
    "a/b/one.png.large",
    "a/b/two.png",
    "a/b/two.png.preview",
    "a/b/two.png.large",
  ]);
  assert.deepEqual(pathsToRemove([]), []);
});
