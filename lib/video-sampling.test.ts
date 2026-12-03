// Run with: node --experimental-strip-types --test lib/video-sampling.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { REPEAT_THRESHOLD, clockTime, frameDifference, sampleTimes, signature } from "./video-sampling.ts";

test("sampleTimes — every 2 seconds from the start, then the end if it runs on", () => {
  assert.deepEqual(sampleTimes(8), [0, 2, 4, 6, 7.9]);
  // Under a second past the last: that frame is close enough to the end.
  assert.deepEqual(sampleTimes(7), [0, 2, 4, 6]);
  assert.deepEqual(sampleTimes(1), [0]);
});

test("sampleTimes — 30 frames at most, spread evenly over a longer video", () => {
  assert.equal(sampleTimes(58).length, 30);
  const sixty = sampleTimes(60);
  assert.equal(sixty.length, 30);
  assert.equal(sixty[29], 59.9);
  const ninety = sampleTimes(90);
  assert.equal(ninety.length, 30);
  assert.equal(ninety[0], 0);
  assert.equal(ninety[29], 89.9);
  assert.ok(ninety[1] > 3 && ninety[1] < 3.2);
});

test("sampleTimes — an unknown length takes the first frame only", () => {
  assert.deepEqual(sampleTimes(Number.NaN), [0]);
  assert.deepEqual(sampleTimes(Infinity), [0]);
  assert.deepEqual(sampleTimes(0), [0]);
});

// A size × size frame of one colour, as RGBA, with an optional band of
// another colour across rows [from, to).
function frame(size: number, rgb: number[], band?: { from: number; to: number; rgb: number[] }): Uint8Array {
  const px = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const row = Math.floor(i / size);
    const c = band && row >= band.from && row < band.to ? band.rgb : rgb;
    px.set([...c, 255], i * 4);
  }
  return px;
}

test("frameDifference — the same picture is 0, a new colour all of it", () => {
  const blue = signature(frame(32, [29, 78, 216]));
  // As bright as the blue in grey, a different colour all the same.
  const green = signature(frame(32, [4, 120, 87]));
  assert.equal(frameDifference(blue, blue), 0);
  assert.equal(frameDifference(blue, green), 1);
  assert.equal(frameDifference(blue, new Uint8Array(0)), 1);
});

test("frameDifference — a line of words over the same background isn't a repeat; noise is", () => {
  const plain = signature(frame(32, [29, 78, 216]));
  const caption = signature(frame(32, [29, 78, 216], { from: 15, to: 16, rgb: [120, 140, 225] }));
  assert.ok(frameDifference(plain, caption) >= REPEAT_THRESHOLD);
  const noisy = signature(frame(32, [33, 74, 220]));
  assert.ok(frameDifference(plain, noisy) < REPEAT_THRESHOLD);
});

test("clockTime — minutes and seconds", () => {
  assert.equal(clockTime(0), "0:00");
  assert.equal(clockTime(4.6), "0:04");
  assert.equal(clockTime(90), "1:30");
});
