// The agency colour theme — ported from the prototype's THEME / PRESETS /
// applyTheme() (frank-prototype.html), keyed by the same names as the CSS
// tokens in app/globals.css.

export const THEME_KEYS = [
  "action",
  "rail",
  "canvas",
  "surface",
  "ink",
  "line",
  "private",
  "amber",
  "green",
  "rose",
  "hl",
  // A table row once its post is Approved or Live, and when it's cancelled
  // (direct instruction, 28 Dec 2026).
  "doneRow",
  "closedRow",
] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];
export type Theme = Record<ThemeKey, string>;

export const DEFAULT_THEME: Theme = {
  action: "#007BFF",
  rail: "#003C61",
  canvas: "#EDF1F6",
  surface: "#FFFFFF",
  ink: "#14161A",
  line: "#E3E6EA",
  private: "#FF5590",
  amber: "#FF8A00",
  green: "#2BB65B",
  rose: "#FF0000",
  hl: "#FFFBF0",
  doneRow: "#FBFEFC",
  closedRow: "#FFFBFB",
};

// The prototype's built-in presets. Each only lists what it changes; applying
// one starts from DEFAULT_THEME, exactly as the prototype does.
export const BUILT_IN_PRESETS: Record<string, Partial<Theme>> = {
  "No Fluff": {
    action: "#007BFF",
    rail: "#003C61",
    canvas: "#EDF1F6",
    ink: "#14161A",
    amber: "#FF8A00",
    green: "#2BB65B",
    rose: "#FF0000",
    hl: "#FFFBF0",
  },
  // Five rails from "mobile-app-design-custom-colors-scheme" by David
  // Michael (Adobe Color), with buttons, page and text to suit (direct
  // instruction, 10 Oct 2026). The palette's teals are a shade darker as
  // buttons, so white words on them stay readable.
  Plum: { action: "#6D4FC2", rail: "#544374", canvas: "#F3F1F7", ink: "#1D1828" },
  Dusk: { action: "#3F6AE0", rail: "#485274", canvas: "#EFF1F6", ink: "#181C2A" },
  Paper: { action: "#1F7A82", rail: "#FDFDFE", canvas: "#F2F4F6", ink: "#13232A" },
  Harbour: { action: "#1B7F89", rail: "#144B5C", canvas: "#EEF4F5", ink: "#10242B" },
  Lagoon: { action: "#144B5C", rail: "#22848D", canvas: "#EDF5F5", ink: "#0F2A30" },
};

export const HEX = /^#[0-9A-Fa-f]{6}$/;

// Whatever is stored, as a complete theme. The original column default wrote
// "highlight" (not the prototype's "hl") and had no "private"; anything
// missing or malformed falls back to the default.
export function normaliseTheme(stored: Record<string, unknown> | null | undefined): Theme {
  const src = { ...(stored ?? {}) } as Record<string, unknown>;
  if (src.hl === undefined && typeof src.highlight === "string") src.hl = src.highlight;
  const out = { ...DEFAULT_THEME };
  for (const k of THEME_KEYS) {
    const v = src[k];
    if (typeof v === "string" && HEX.test(v)) out[k] = v.toUpperCase();
  }
  return out;
}

export function presetTheme(preset: Partial<Theme>): Theme {
  return { ...DEFAULT_THEME, ...preset };
}

// Which preset (if any) the theme currently is — every key the preset sets
// has to match, as in the prototype's matchPreset().
export function matchPreset(theme: Theme, presets: Record<string, Partial<Theme>>): string | null {
  for (const [name, p] of Object.entries(presets)) {
    if (Object.entries(p).every(([k, v]) => theme[k as ThemeKey]?.toUpperCase() === v?.toUpperCase())) {
      return name;
    }
  }
  return null;
}

function isDark(hex: string) {
  const c = hex.replace("#", "");
  const l =
    (parseInt(c.slice(0, 2), 16) * 0.299 + parseInt(c.slice(2, 4), 16) * 0.587 + parseInt(c.slice(4, 6), 16) * 0.114) /
    255;
  return l < 0.62;
}

// A row's colour while it's pointed at: a little more of the same (the
// colour multiplied by itself), so there's one colour to choose, not two.
export function deeper(hex: string): string {
  const part = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round((v * v) / 255).toString(16).padStart(2, "0");
  };
  return `#${part(1)}${part(3)}${part(5)}`.toUpperCase();
}

const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const mix = (a: string, b: string, share: number) => toHex(parts(a).map((v, i) => v * (1 - share) + parts(b)[i] * share));

function luminance(hex: string) {
  const [r, g, b] = parts(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Dark (phase261): Frank's own page, cards, words and lines, the same as
// globals.css's.
const DARK_SURFACE = "#1F2731";
const DARK_RAIL = "#0B1118";

// A workspace's colour as words on a dark card: lighter, until it reads.
export function readableOnDark(hex: string): string {
  let out = hex;
  for (let share = 0.05; contrast(out, DARK_SURFACE) < 4.5 && share <= 1; share += 0.05) out = mix(hex, "#FFFFFF", share);
  return out;
}
// Its menu bar, much darker but still its own; a light one, near black.
export function darkRail(hex: string): string {
  return isDark(hex) ? mix(hex, DARK_RAIL, 0.55) : "#141B24";
}

// The tokens a workspace's colours set, plus the tints derived from them
// (soft backgrounds behind tags, the second rail shade), as the
// prototype's applyTheme() did. On a screen in Dark, its button, menu bar
// and status colours are kept, made to read; the page, cards and words are
// Frank's own, as a workspace's were chosen for light. The light ones are
// kept too (--light-*), for the posts drawn on a dark page.
export function themeCss(theme: Theme): string {
  const light: Record<string, string> = {
    action: theme.action,
    ink: theme.ink,
    canvas: theme.canvas,
    surface: theme.surface,
    line: theme.line,
    rail: theme.rail,
    amber: theme.amber,
    green: theme.green,
    rose: theme.rose,
    hl: theme.hl,
    "done-row": theme.doneRow,
    "done-on": deeper(theme.doneRow),
    "closed-row": theme.closedRow,
    "closed-on": deeper(theme.closedRow),
    private: theme.private,
    "private-bg": theme.private + "14",
    "action-soft": theme.action + "14",
    blue: theme.action,
    "blue-bg": theme.action + "14",
    "amber-bg": theme.amber + "16",
    "green-bg": theme.green + "1E",
    "rose-bg": theme.rose + "16",
    "rail-2": theme.rail + "CC",
  };
  const rail = darkRail(theme.rail);
  const dark: Record<string, string> = { rail, "rail-2": mix(rail, "#FFFFFF", 0.1) };
  for (const k of ["action", "amber", "green", "rose", "private"] as const) {
    const own = readableOnDark(theme[k]);
    dark[k] = own;
    dark[`${k}-fill`] = theme[k];
    dark[k === "action" ? "action-soft" : `${k}-bg`] = own + "26";
  }
  dark.blue = dark.action;
  dark["blue-bg"] = dark["action-soft"];
  const set = (tokens: Record<string, string>, prefix = "") =>
    Object.entries(tokens)
      .map(([k, v]) => `--${prefix}${k}:${v};`)
      .join("");
  // html:root, to come before globals.css's own whichever loads last.
  return `html:root{${set(light)}${set(light, "light-")}}@media screen{html:root[data-theme="dark"]{${set(dark)}}}`;
}

// Onto the page, in a style element of its own rather than on the page's
// element, so what's printed is light whatever's on screen. A light rail
// has dark words on it, except in Dark, where every rail is dark.
export function applyTheme(theme: Theme, dark = false) {
  let el = document.getElementById("agency-theme");
  if (!el) {
    el = document.createElement("style");
    el.id = "agency-theme";
    document.head.append(el);
  }
  el.textContent = themeCss(theme);
  document.body.classList.toggle("lightrail", !dark && !isDark(theme.rail));
}

// Equality for theme/preset objects that ignores key order — jsonb gives
// keys back in its own order, so a plain JSON.stringify comparison calls
// an unchanged saved preset "different".
export function sameColours(a: unknown, b: unknown): boolean {
  const canon = (v: unknown): unknown =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v as object)
            .sort()
            .map((k) => [k, canon((v as Record<string, unknown>)[k])]),
        )
      : v;
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
}
