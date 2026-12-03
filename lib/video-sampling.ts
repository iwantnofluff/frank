// Which moments of a video Check Creative and Check Design look at
// (direct instruction, 3 Dec 2026): a frame every 2 seconds, at most 30,
// spread evenly over a longer video; and whether a frame barely differs
// from the one kept before it, so a held shot is sent once. Pure, so it's
// tested on its own; lib/video-frames.ts does the grabbing in the browser.

export const FRAME_EVERY_S = 2;
export const MAX_FRAMES = 30;
// Wide enough to read on-screen text, small enough to keep each frame
// cheap to send (decided directly: small frames, repeats skipped).
export const FRAME_WIDTH = 540;
// Two frames are compared as small colour copies, 32 by 32 patches: a
// patch has changed when any colour in it moved by more than 20 out of
// 255, and a frame is a repeat when fewer than 3 of its 1,024 patches
// changed. Measured on a recorded video (3 Dec 2026): a held shot's
// compression noise changed 1 patch, a small two-word line appearing over
// the same background 4, a headline changing 21.
export const SIGNATURE_SIZE = 32;
export const PATCH_THRESHOLD = 20;
export const REPEAT_THRESHOLD = 0.0025;

const round = (t: number) => Math.round(t * 100) / 100;

// The times to take frames at, in seconds: 0, then every 2 seconds, then
// the last moment if the video runs on past the last of those; past 30
// frames, 30 spread evenly from start to end.
export function sampleTimes(duration: number, every = FRAME_EVERY_S, max = MAX_FRAMES): number[] {
  if (!Number.isFinite(duration) || duration <= 0) return [0];
  const end = Math.max(0, duration - 0.1);
  if (end > every * (max - 1)) return Array.from({ length: max }, (_, i) => round((end * i) / (max - 1)));
  const times: number[] = [];
  for (let t = 0; t <= end; t += every) times.push(round(t));
  if (end - times[times.length - 1] > every / 2) times.push(round(end));
  return times;
}

// A frame's small copy from its RGBA pixels: red, green and blue for each
// patch, the transparency dropped.
export function signature(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  const out = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0; i < rgba.length / 4; i++) {
    out[i * 3] = rgba[i * 4];
    out[i * 3 + 1] = rgba[i * 4 + 1];
    out[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return out;
}

// How much of the picture changed between two small copies: the share of
// patches, 0 to 1, where a colour moved by more than PATCH_THRESHOLD.
export function frameDifference(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length || !a.length) return 1;
  const patches = a.length / 3;
  let changed = 0;
  for (let i = 0; i < a.length; i += 3) {
    if (
      Math.abs(a[i] - b[i]) > PATCH_THRESHOLD ||
      Math.abs(a[i + 1] - b[i + 1]) > PATCH_THRESHOLD ||
      Math.abs(a[i + 2] - b[i + 2]) > PATCH_THRESHOLD
    )
      changed++;
  }
  return changed / patches;
}

// "0:04", "1:30": a frame's time as the team reads it.
export function clockTime(t: number): string {
  const whole = Math.floor(t);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
