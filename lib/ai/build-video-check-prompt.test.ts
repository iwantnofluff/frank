// Run with: node --experimental-strip-types --test lib/ai/build-video-check-prompt.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { VIDEO_OPINION_AREAS, buildVideoCheckPrompt, videoCheckAreas, videoCheckFindings } from "./build-video-check-prompt.ts";

const base = {
  formatLabel: "Instagram Reel",
  duration: 21.4,
  frameTimes: [0, 2, 6, 10, 21.3],
  textOnImage: "Tired of slow mornings?\nTry Brew in 60 seconds",
  hasThumbnail: true,
  thumbnailText: "60-second coffee",
  voiceover: "Mornings are hard. Brew makes them easy.",
};

test("buildVideoCheckPrompt — names the frames, the thumbnail and every piece of writing", () => {
  const prompt = buildVideoCheckPrompt(base);
  assert.match(prompt, /a social post \(Instagram Reel\), 21 seconds long/);
  assert.match(prompt, /5 still frames[^]*"Frame at 0:00" to "Frame at 0:21"/);
  assert.match(prompt, /"Thumbnail": the cover image/);
  assert.match(prompt, /Text on Image \(the words meant to appear on screen, in order\):\nTired of slow mornings\?/);
  assert.match(prompt, /Thumbnail Text on Image:\n60-second coffee/);
  assert.match(prompt, /VO script[^]*Mornings are hard/);
  assert.match(prompt, /Say if a key point is only in the VO script/);
  assert.match(prompt, /exactly 9 blocks/);
});

test("buildVideoCheckPrompt — with no Text on Image, thumbnail or VO, only Frank's view", () => {
  const input = { ...base, textOnImage: " ", hasThumbnail: false, thumbnailText: "", voiceover: "" };
  const prompt = buildVideoCheckPrompt(input);
  assert.doesNotMatch(prompt, /Thumbnail|Text on Image:/);
  assert.match(prompt, /\(none written\)/);
  assert.match(prompt, /exactly 7 blocks/);
  assert.deepEqual(videoCheckAreas(input), [...VIDEO_OPINION_AREAS]);
});

test("videoCheckFindings — matched by title in the asked order, a missing one said", () => {
  const areas = videoCheckAreas(base);
  const reply = [
    "TONE: OK\nTITLE: Hook\nBODY: Opens on a face and a question.",
    "TONE: WARN\nTITLE: Text on Image\nBODY: At 0:06 it says 'Try Brew in 30 seconds', not 60.",
    "TONE: WARN\nTITLE: Thumbnail\nBODY: Says 'coffee in 60', not '60-second coffee'.",
  ].join("\n---\n");
  const found = videoCheckFindings(reply, areas);
  assert.deepEqual(
    found.map((f) => [f.title, f.tone]),
    areas.map((a) => [a, a === "Hook" ? "ok" : "warn"]),
  );
  assert.match(found[0].body, /30 seconds/);
  assert.match(found[3].body, /couldn't read a result/);
});
