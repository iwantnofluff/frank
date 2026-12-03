import { parseCheckFindings, type CheckFinding } from "./build-check-prompt.ts";
import { clockTime } from "../video-sampling.ts";

// Check Creative on a video (direct instruction, 3 Dec 2026): its frames,
// taken every 2 seconds in the browser, against its Text on Image; its
// thumbnail against the Thumbnail Text on Image; then Frank's own view of
// the video as a piece of social content. Pure, as
// build-creative-check-prompt.ts is; the route attaches each frame as an
// image titled "Frame at m:ss", in time order, then the thumbnail titled
// "Thumbnail".

export const VIDEO_OPINION_AREAS = ["Hook", "Story Flow", "Pacing", "Sound Off", "Safe Zones", "Brand", "Call To Action"] as const;

export interface VideoCheckInput {
  // The post's formats, as the team names them ("Instagram Reel").
  formatLabel: string;
  // Seconds; 0 when the browser couldn't tell.
  duration: number;
  // Each attached frame's time, in order.
  frameTimes: number[];
  textOnImage: string;
  hasThumbnail: boolean;
  thumbnailText: string;
  voiceover: string;
}

// The findings asked for, in order: the two that compare words only when
// there's something to compare.
export function videoCheckAreas(input: Pick<VideoCheckInput, "textOnImage" | "hasThumbnail">): string[] {
  return [...(input.textOnImage.trim() ? ["Text on Image"] : []), ...(input.hasThumbnail ? ["Thumbnail"] : []), ...VIDEO_OPINION_AREAS];
}

export function buildVideoCheckPrompt(input: VideoCheckInput): string {
  const { formatLabel, duration, frameTimes, textOnImage, hasThumbnail, thumbnailText, voiceover } = input;
  const areas = videoCheckAreas(input);
  const length = duration > 0 ? `, ${Math.round(duration)} seconds long` : "";
  const parts: string[] = [
    "You review short social videos for a creative agency's team before they go to the client.",
    [
      `The video is a social post${formatLabel ? ` (${formatLabel})` : ""}${length}. You can't watch it: attached, in time order, are ${frameTimes.length} still frame${frameTimes.length === 1 ? "" : "s"} taken from it about every 2 seconds, each titled with its time (from "Frame at ${clockTime(frameTimes[0] ?? 0)}" to "Frame at ${clockTime(frameTimes[frameTimes.length - 1] ?? 0)}").`,
      "A frame that barely changed from the one before was left out, so a longer gap between times means the picture held. Words shown only briefly between two frames may be in neither.",
      hasThumbnail ? `Last is an image titled "Thumbnail": the cover image chosen for the video.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  ];
  if (textOnImage.trim()) parts.push(`Text on Image (the words meant to appear on screen, in order):\n${textOnImage.trim()}`);
  if (hasThumbnail)
    parts.push(`Thumbnail Text on Image:\n${thumbnailText.trim() ? thumbnailText.trim() : "(none: nothing was meant to be written on it)"}`);
  parts.push(
    `VO script (what the viewer is meant to hear; you can't hear the audio):\n${voiceover.trim() ? voiceover.trim() : "(none written)"}`,
  );

  const lines: Record<string, string> = {
    "Text on Image": `Text on Image: read the words on the frames in order and compare them with the Text on Image. Look for words missing or added, misspellings, wrong numbers, prices or dates, wording changed, and lines in the wrong order. Ignore line breaks, capitals used for style, and small print such as a logo, handle or legal line. Quote what's on screen and what it should say, with the frame's time. If a line appears in no frame, say it wasn't seen, which may mean it's missing or shown too briefly.`,
    Thumbnail: `Thumbnail: the same check for the thumbnail against its Thumbnail Text on Image. Where nothing was meant to be written, it is OK if it has no headline text and WARN if it has some.`,
    Hook: "Hook: whether the first 2 to 3 seconds would stop someone scrolling: a clear subject, movement, a face, or a promise in words on screen from the start.",
    "Story Flow": "Story Flow: whether the frames build to one clear point in a sensible order, or wander, repeat, or bury the point.",
    Pacing:
      "Pacing: whether each line of on-screen text stays up long enough to read (about a second for every three or four words), judged by how many frames show it, and whether any shot holds too long.",
    "Sound Off": `Sound Off: most people watch without sound, so whether the point comes across from what's on screen alone.${voiceover.trim() ? " Say if a key point is only in the VO script." : ""}`,
    "Safe Zones":
      "Safe Zones: whether text and the logo stay clear of where the app's own buttons and caption sit: on a Reel or Short about the top 14% and the bottom 35% and the right edge, on a Story the top and bottom 14%; on other formats, clear of the edges.",
    Brand: "Brand: whether the brand or its logo shows, and early enough that a viewer who leaves halfway knows whose it was.",
    "Call To Action": "Call To Action: whether it ends on a clear next step for the viewer, shown on screen.",
  };
  parts.push(
    [
      "Check these, in this order:",
      ...areas.map((a) => lines[a]),
      `Hook to Call To Action are your own view as an experienced social media creative director: be direct and specific to this video, never generic, and name the frame's time where it helps.`,
      "Each is OK when it works and WARN when something should change: say what and where, plainly, in one or two sentences.",
      `Reply with exactly ${areas.length} blocks, in the order above, separated by a line containing only ---, each written as:`,
      "TONE: OK or WARN",
      `TITLE: <${areas.join(", ")}>`,
      "BODY: <one or two sentences>",
    ].join("\n"),
  );
  return parts.join("\n\n");
}

// The findings, in order: the model's matched by title, else by order; one
// it left out says so.
export function videoCheckFindings(reply: string, areas: string[]): CheckFinding[] {
  const parsed = parseCheckFindings(reply);
  const named = new Map<string, CheckFinding>();
  // Longest names first, so "Text on Image" isn't taken for another.
  const byLength = [...areas].sort((a, b) => b.length - a.length);
  for (const f of parsed) {
    const area = byLength.find((a) => f.title.toLowerCase().includes(a.toLowerCase()));
    if (area && !named.has(area)) named.set(area, f);
  }
  return areas.map((area, i) => {
    const found = named.get(area) ?? (named.size === 0 ? parsed[i] : undefined);
    return found
      ? { ...found, title: area }
      : { tone: "warn", title: area, body: "Frank couldn't read a result for this one. Try the check again." };
  });
}
