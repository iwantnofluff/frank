import { test } from "node:test";
import assert from "node:assert/strict";
import { CURRENT } from "./current-release.ts";
import { RELEASES } from "./releases.ts";

test("the version every page shows is the newest release's", () => {
  assert.deepEqual(CURRENT, { version: RELEASES[0].version, date: RELEASES[0].date });
});
