import { LARGER_SIZES } from "./display-sizes.mjs";

// How large Frank is (phase260): each person's own, from My Profile's
// Preferences. Compact is Frank's own size; the others make everything that
// much larger. The numbers are shared with the stylesheet's build step
// (postcss.config.mjs), which makes every size in globals.css follow them.
export type DisplaySize = "compact" | "standard" | "comfortable";

export const DISPLAY_SCALES: Record<DisplaySize, number> = { compact: 1, ...LARGER_SIZES };

export const DISPLAY_SIZES: { key: DisplaySize; label: string; hint: string }[] = [
  { key: "compact", label: "Compact", hint: "The most on screen at once. What everyone starts on." },
  { key: "standard", label: "Standard", hint: "A little larger." },
  { key: "comfortable", label: "Comfortable", hint: "The largest, about the size of Slack." },
];

// The narrowest window with room for the layout at Compact. A larger size is
// used only where it leaves as much (globals.css's own @media, 985 and
// 1049px); a narrower window steps down a size.
const LEAST_ROOM = 920;

export function roomFor(size: DisplaySize): number {
  return Math.ceil(LEAST_ROOM * DISPLAY_SCALES[size]);
}

// The scale in use for a size in a window this wide.
export function scaleAt(size: DisplaySize, windowWidth: number): number {
  const order: DisplaySize[] = ["comfortable", "standard"];
  const fits = order.slice(order.indexOf(size)).find((s) => windowWidth >= roomFor(s));
  return size === "compact" || !fits ? 1 : DISPLAY_SCALES[fits];
}

export function asDisplaySize(value: string | null | undefined): DisplaySize {
  return value === "standard" || value === "comfortable" ? value : "compact";
}

// A width or height set in code rather than in globals.css, so it follows too.
export function scaled(px: number): string {
  return `calc(${px}px * var(--ts))`;
}
