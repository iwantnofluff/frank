// A video's frames for Check Creative and Check Design (direct instruction,
// 3 Dec 2026): taken in the browser, which already plays the video, at the
// times lib/video-sampling.ts picks, 540 wide as JPEGs, a frame that barely
// changed from the one kept before it left out. Nothing is saved: they go
// with the check's request. The video must allow it (crossOrigin
// "anonymous", and storage's CORS, as lib/video-frame.ts says).

import { FRAME_WIDTH, REPEAT_THRESHOLD, SIGNATURE_SIZE, frameDifference, sampleTimes, signature } from "@/lib/video-sampling";

export interface VideoFrame {
  // Seconds into the video.
  t: number;
  // The JPEG, base64, without its data: prefix.
  data: string;
}

const QUALITY = 0.8;
const WAIT_MS = 15_000;

// One video file's frames, once per page: a storage key is never reused for
// another file, so both checks share one grab.
const grabbed = new Map<string, Promise<{ duration: number; frames: VideoFrame[] }>>();

export function videoFrames(storageKey: string, url: string): Promise<{ duration: number; frames: VideoFrame[] }> {
  let found = grabbed.get(storageKey);
  if (!found) {
    found = grab(url);
    grabbed.set(storageKey, found);
    // A failed grab is tried afresh next time.
    found.catch(() => grabbed.delete(storageKey));
  }
  return found;
}

function waitFor(video: HTMLVideoElement, event: "loadeddata" | "seeked"): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(new Error("The video took too long to load. Try the check again.")), WAIT_MS);
    const ok = () => done();
    const failed = () => done(new Error("Frank couldn't open this video to read its frames."));
    function done(err?: Error) {
      clearTimeout(timer);
      video.removeEventListener(event, ok);
      video.removeEventListener("error", failed);
      if (err) reject(err);
      else resolve();
    }
    video.addEventListener(event, ok);
    video.addEventListener("error", failed);
  });
}

async function grab(url: string): Promise<{ duration: number; frames: VideoFrame[] }> {
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const loaded = waitFor(video, "loadeddata");
  video.src = url;
  try {
    await loaded;
    // A file that doesn't state its length (a recorded WebM, some phone
    // exports) says Infinity until it's been read to the end.
    if (!Number.isFinite(video.duration)) {
      const seeked = waitFor(video, "seeked");
      video.currentTime = Number.MAX_SAFE_INTEGER;
      await seeked;
    }
    const { videoWidth: vw, videoHeight: vh, duration } = video;
    if (!vw || !vh) throw new Error("Frank couldn't open this video to read its frames.");
    const w = Math.min(FRAME_WIDTH, vw);
    const h = Math.round((vh * w) / vw);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const small = document.createElement("canvas");
    small.width = SIGNATURE_SIZE;
    small.height = SIGNATURE_SIZE;
    const smallCtx = small.getContext("2d", { willReadFrequently: true })!;

    const frames: VideoFrame[] = [];
    let last: Uint8Array | null = null;
    for (const t of sampleTimes(duration)) {
      if (Math.abs(video.currentTime - t) > 0.01) {
        const seeked = waitFor(video, "seeked");
        video.currentTime = t;
        await seeked;
      }
      ctx.drawImage(video, 0, 0, w, h);
      smallCtx.drawImage(canvas, 0, 0, SIGNATURE_SIZE, SIGNATURE_SIZE);
      let sig: Uint8Array;
      let data: string;
      try {
        sig = signature(smallCtx.getImageData(0, 0, SIGNATURE_SIZE, SIGNATURE_SIZE).data);
        data = canvas.toDataURL("image/jpeg", QUALITY).split(",")[1] ?? "";
      } catch {
        throw new Error("This video's frames couldn't be copied, so Frank can't read them.");
      }
      if (last && frameDifference(last, sig) < REPEAT_THRESHOLD) continue;
      last = sig;
      frames.push({ t, data });
    }
    return { duration: Number.isFinite(duration) ? duration : 0, frames };
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}
