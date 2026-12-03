import type { Attachment } from "./attachment";
import { sniffImage } from "./artwork-image";
import { MAX_FRAMES, clockTime } from "@/lib/video-sampling";

// A frame is 540 wide (lib/video-frames.ts); this is several times what
// one ever is.
const MAX_FRAME_BYTES = 600 * 1024;

// A video's frames as the browser sent them (lib/video-frames.ts), as
// attachments titled "Frame at m:ss", in time order: at most 30, each an
// image of a sane size; anything else is left out.
export function frameAttachments(raw: unknown): { times: number[]; attachments: Attachment[] } {
  const frames: { t: number; attachment: Attachment }[] = [];
  if (Array.isArray(raw)) {
    for (const f of raw.slice(0, MAX_FRAMES) as { t?: unknown; data?: unknown }[]) {
      if (typeof f?.t !== "number" || !Number.isFinite(f.t) || f.t < 0 || typeof f.data !== "string") continue;
      const bytes = Buffer.from(f.data, "base64");
      const mediaType = bytes.length <= MAX_FRAME_BYTES ? sniffImage(bytes) : null;
      if (!mediaType) continue;
      frames.push({ t: f.t, attachment: { base64: bytes.toString("base64"), mediaType, title: `Frame at ${clockTime(f.t)}` } });
    }
  }
  frames.sort((a, b) => a.t - b.t);
  return { times: frames.map((f) => f.t), attachments: frames.map((f) => f.attachment) };
}

// Up to n of them, spread evenly, first and last kept.
export function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  if (n <= 1) return items.slice(0, n);
  return Array.from({ length: n }, (_, i) => items[Math.round((i * (items.length - 1)) / (n - 1))]);
}
