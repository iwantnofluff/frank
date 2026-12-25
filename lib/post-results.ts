import type { RPost } from "./client-report.ts";

// How a live post did (phase239), from Instagram alone (decided directly:
// nothing is typed in). Today it gives Frank likes and comments; the others
// show once it gives those.

export const FIGURES = [
  { key: "likes", label: "Likes" },
  { key: "comments", label: "Comments" },
  { key: "views", label: "Views" },
  { key: "reach", label: "Accounts reached" },
  { key: "saves", label: "Saves" },
  { key: "shares", label: "Shares" },
  { key: "profile_visits", label: "Profile visits" },
  { key: "follows", label: "Follows" },
  { key: "facebook_views", label: "Facebook views" },
] as const;
export type FigureKey = (typeof FIGURES)[number]["key"];
export type Figures = Partial<Record<FigureKey, number>>;

// Only known figures, each a whole number from 0.
export function cleanFigures(raw: unknown): Figures {
  const out: Figures = {};
  if (!raw || typeof raw !== "object") return out;
  for (const f of FIGURES) {
    const v = (raw as Record<string, unknown>)[f.key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) continue;
    out[f.key] = Math.round(v);
  }
  return out;
}

export function figuresOf(post: Pick<RPost, "read">): Figures {
  return post.read;
}

// Likes, comments, saves and shares together, from those known; null with
// none.
export function interactions(f: Figures): number | null {
  const known = [f.likes, f.comments, f.saves, f.shares].filter((n): n is number => n !== undefined);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

// Of the accounts reached, once every part of it is known: short of one it
// would read lower than it is.
export function engagementRate(f: Figures): number | null {
  if (!f.reach || [f.likes, f.comments, f.saves, f.shares].some((n) => n === undefined)) return null;
  return interactions(f)! / f.reach;
}

// A month's posts together: each figure added up over the posts that have
// it, and null where none does, never 0. The rate is of the posts whose
// every part is known.
export interface Totals {
  posts: number; // with any figures
  figures: Figures;
  interactions: number | null;
  average: number | null; // interactions a post
  rate: number | null;
}
export function totalsOf(list: Figures[]): Totals {
  const figures: Figures = {};
  for (const { key } of FIGURES) {
    const known = list.flatMap((f) => f[key] ?? []);
    if (known.length) figures[key] = known.reduce((a, b) => a + b, 0);
  }
  const each = list.flatMap((f) => interactions(f) ?? []);
  const sum = each.reduce((a, b) => a + b, 0);
  const rated = list.filter((f) => engagementRate(f) !== null);
  return {
    posts: list.filter((f) => Object.keys(f).length).length,
    figures,
    interactions: each.length ? sum : null,
    average: each.length ? sum / each.length : null,
    rate: rated.length ? rated.reduce((n, f) => n + interactions(f)!, 0) / rated.reduce((n, f) => n + f.reach!, 0) : null,
  };
}

export interface DatedPost {
  id: string;
  at: Date;
  format: string | null;
  figures: Figures;
}
export interface Baseline {
  average: number;
  posts: number;
  // Against the same format's posts; false, all of the client's.
  sameFormat: boolean;
}

export const BASE_DAYS = 90;
export const BASE_POSTS = 3;

// The client's own average to set a post against: its posts from the 90
// days before it, of the same format where there are three, else all of
// them, else none. A post isn't in its own average.
export function baselineFor(post: DatedPost, all: DatedPost[], key: FigureKey): Baseline | null {
  const from = post.at.getTime() - BASE_DAYS * 86_400_000;
  const before = all.filter((p) => p.id !== post.id && p.at < post.at && p.at.getTime() >= from && p.figures[key] !== undefined);
  const same = before.filter((p) => p.format === post.format);
  const base = same.length >= BASE_POSTS ? same : before;
  if (base.length < BASE_POSTS) return null;
  return { average: base.reduce((n, p) => n + p.figures[key]!, 0) / base.length, posts: base.length, sameFormat: base === same };
}

// Average likes and comments by format, for formats with two posts or more:
// one post is no pattern.
export function byFormatFacts(posts: DatedPost[], label: (format: string | null) => string): string[] {
  const groups = new Map<string | null, DatedPost[]>();
  for (const p of posts) if (p.figures.likes !== undefined) groups.set(p.format, [...(groups.get(p.format) ?? []), p]);
  const mean = (list: DatedPost[], key: FigureKey) => {
    const known = list.flatMap((p) => (p.figures[key] === undefined ? [] : [p.figures[key]!]));
    return known.length === list.length ? Math.round((known.reduce((a, b) => a + b, 0) / known.length) * 10) / 10 : null;
  };
  return [...groups]
    .filter(([, list]) => list.length > 1)
    .map(([format, list]) => {
      const comments = mean(list, "comments");
      return `${label(format)}: ${list.length} posts, averaging ${mean(list, "likes")} likes${comments === null ? "" : ` and ${comments} comments`}.`;
    });
}

// "Anchor: it kept the followers you have." as its heading and words; a
// line with no heading is all words. Bullets and stars a model or a paste
// adds are dropped.
export function analysisLines(text: string): { head: string | null; body: string }[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").replace(/\*\*/g, "").trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^([^:.]{2,70}):\s+(.+)$/);
      return m ? { head: m[1], body: m[2] } : { head: null, body: l };
    });
}
