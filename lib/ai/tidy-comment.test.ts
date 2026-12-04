// Run with: node --experimental-strip-types --test lib/ai/tidy-comment.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTidyCommentPrompt, tidiedComment } from "./tidy-comment.ts";

test("buildTidyCommentPrompt — what was heard, and to keep their words and meaning", () => {
  const p = buildTidyCommentPrompt("  um so the logo is like too small make it bigger  ");
  assert.match(p, /What was heard:\num so the logo is like too small make it bigger$/);
  assert.match(p, /Keep their words, their meaning, their language and their tone/);
  assert.match(p, /Reply with the tidied comment only/);
});

test("tidiedComment — the text as it came, unwrapped; what was heard if it came back empty", () => {
  assert.equal(tidiedComment("The logo is too small. Make it bigger.", "x"), "The logo is too small. Make it bigger.");
  assert.equal(tidiedComment("“The logo is too small.”", "x"), "The logo is too small.");
  assert.equal(tidiedComment('"Make it bigger."', "x"), "Make it bigger.");
  assert.equal(tidiedComment("Tidied comment: Make it bigger.", "x"), "Make it bigger.");
  assert.equal(tidiedComment("   ", " make it bigger "), "make it bigger");
});
