// Run with: node --experimental-strip-types --test lib/concept-paragraphs.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { visualParagraphs } from "./concept-paragraphs.ts";

test("a carousel's slides each start a paragraph, after the overall direction", () => {
  const text =
    "An 8-slide carousel styled as a storyboard. Leave the logo off all slides. Slide 1. Cover with the Text on Image. Slide 2. Frame of the neighbour. Annotation reads 'Beat 1.' Slide 10: The close.";
  assert.deepEqual(visualParagraphs(text), [
    "An 8-slide carousel styled as a storyboard. Leave the logo off all slides.",
    "Slide 1. Cover with the Text on Image.",
    "Slide 2. Frame of the neighbour. Annotation reads 'Beat 1.'",
    "Slide 10: The close.",
  ]);
});

test("line breaks already there are its paragraphs; one slide mentioned, or none, stays one", () => {
  assert.deepEqual(visualParagraphs("Overall.\n\nSlide 1. Cover.\nSlide 2. End."), ["Overall.", "Slide 1. Cover.", "Slide 2. End."]);
  assert.deepEqual(visualParagraphs("Kids on indoor turf in the rain."), ["Kids on indoor turf in the rain."]);
  assert.deepEqual(visualParagraphs("A reel. Slide 7 gives them three questions."), ["A reel. Slide 7 gives them three questions."]);
  assert.deepEqual(visualParagraphs(null), []);
  // A lower-case mention isn't a slide's start.
  assert.deepEqual(visualParagraphs("Story 1. Hook. Story 2. Payoff. the slide 3 idea"), ["Story 1. Hook.", "Story 2. Payoff. the slide 3 idea"]);
});
