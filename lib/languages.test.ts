import { test } from "node:test";
import assert from "node:assert/strict";

import { LANGUAGES, languageGroups } from "./languages.ts";

test("languages are A to Z, English among them", () => {
  assert.deepEqual([...LANGUAGES], [...LANGUAGES].sort());
  assert.ok(LANGUAGES.indexOf("English") > LANGUAGES.indexOf("Dutch"));
});

test("a client's starred languages come first, in the list's order, the rest after", () => {
  const { starred, rest } = languageGroups(["Hindi", "English", "Klingon"]);
  assert.deepEqual(starred, ["English", "Hindi"]);
  assert.equal(rest.length, LANGUAGES.length - 2);
  assert.ok(!rest.includes("English") && !rest.includes("Hindi"));
  assert.deepEqual(languageGroups(null), { starred: [], rest: [...LANGUAGES] });
});
