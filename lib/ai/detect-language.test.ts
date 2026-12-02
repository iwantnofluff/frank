// Run with: node --experimental-strip-types --test lib/ai/detect-language.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { enoughToDetect, parseDetectedLanguage } from "./detect-language.ts";

test("parseDetectedLanguage takes one name from the list, else nothing", () => {
  assert.equal(parseDetectedLanguage("Hinglish"), "Hinglish");
  assert.equal(parseDetectedLanguage(" french.\n"), "French");
  assert.equal(parseDetectedLanguage('"Hindi"'), "Hindi");
  assert.equal(parseDetectedLanguage("Unknown"), null);
  assert.equal(parseDetectedLanguage("It is English"), null);
  assert.equal(parseDetectedLanguage("Klingon"), null);
});

test("enoughToDetect wants a few real words, not tags, handles or links", () => {
  assert.equal(enoughToDetect("Christmas bakes are back on the market"), true);
  assert.equal(enoughToDetect("#sale #offer @brand https://x.co"), false);
  assert.equal(enoughToDetect("Big sale"), false);
  assert.equal(enoughToDetect("यह बहुत अच्छा है दोस्तों"), true);
});
