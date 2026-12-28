import { isSignedOff } from "./stage-labels.ts";
import { computeAnalytics, type AComment, type AEvent, type APost, type AVersion } from "./analytics.ts";

// A project's health for a month (decided directly, 14 Dec 2026): one score
// out of 100, its parts on hover, for the team. Each part sets the
// project's posts planned that month against the workspace's posts planned
// that month: matching the workspace scores 75, better above it, worse
// below, 0 to 100. Finished means approved (decided directly), on time
// means approved by the post's planned (or due) date. The overall score
// weighs whichever parts have something to measure.

export type HealthTone = "good" | "fair" | "poor";

export interface HealthPart {
  key: string;
  label: string;
  weight: number;
  better: "higher" | "lower";
  mine: number | null;
  average: number | null;
  score: number | null;
  kind: "share" | "perPost";
}

export interface ProjectHealth {
  score: number | null;
  tone: HealthTone | null;
  parts: HealthPart[];
  // The month's posts: planned, due by now, approved by their date.
  planned: number;
  due: number;
  onTime: number;
}

// When a post is due: its planned date, else (Other Content) its due date,
// at the end of that day.
export function dueAt(p: Pick<APost, "scheduledAt" | "dueOn" | "dueBy">): string | null {
  if (p.scheduledAt) return p.scheduledAt;
  if (p.dueBy) return p.dueBy;
  if (p.dueOn) return new Date(`${p.dueOn}T23:59:59`).toISOString();
  return null;
}

const PARTS: { key: string; label: string; weight: number; better: "higher" | "lower"; kind: "share" | "perPost" }[] = [
  { key: "onTime", label: "Approved on time", weight: 40, better: "higher", kind: "share" },
  { key: "sentAhead", label: "Sent ahead, as promised", weight: 15, better: "higher", kind: "share" },
  { key: "firstTime", label: "Approved first time", weight: 15, better: "higher", kind: "share" },
  { key: "rework", label: "Rework", weight: 10, better: "lower", kind: "perPost" },
  { key: "clientComments", label: "Client comments", weight: 10, better: "lower", kind: "perPost" },
  { key: "negative", label: "Negative feedback", weight: 10, better: "lower", kind: "share" },
];

// One part's score: 75 at the workspace's figure, moved by how far off it
// is, relative to it (shares never measured against less than 10%, per-post
// figures against less than 0.5, so a near-zero average doesn't swing it).
export function partScore(mine: number | null, average: number | null, better: "higher" | "lower", kind: "share" | "perPost"): number | null {
  if (mine === null || average === null) return null;
  const floor = kind === "share" ? 0.1 : 0.5;
  const off = (mine - average) / Math.max(Math.abs(average), floor);
  const score = 75 + 50 * (better === "higher" ? off : -off);
  return Math.round(Math.min(100, Math.max(0, score)));
}

export function toneOf(score: number | null): HealthTone | null {
  if (score === null) return null;
  return score >= 75 ? "good" : score >= 55 ? "fair" : "poor";
}

// Whether it's planned (or due) in the month from `start` up to `end`. As
// times, not text: a post at midnight on the 1st was put in the month before.
export function plannedIn(p: Pick<APost, "scheduledAt" | "dueOn" | "dueBy">, start: Date, end: Date): boolean {
  const at = dueAt(p);
  if (at === null) return false;
  const t = new Date(at).getTime();
  return t >= start.getTime() && t < end.getTime();
}

function figures(posts: APost[], events: AEvent[], versions: AVersion[], comments: AComment[], now: Date, lead: (clientId: string) => number) {
  const nowIso = now.toISOString();
  const due = posts.filter((p) => {
    const at = dueAt(p);
    return at !== null && at <= nowIso;
  });
  const onTime = due.filter((p) => isSignedOff(p.stage) && p.approvedAt && p.approvedAt <= dueAt(p)!);
  const a = computeAnalytics(posts, events, versions, comments, now, lead);
  const scored = a.feedback.sentiment.positive + a.feedback.sentiment.neutral + a.feedback.sentiment.negative;
  const per = (n: number) => (posts.length ? n / posts.length : null);
  return {
    due: due.length,
    onTimeCount: onTime.length,
    values: {
      onTime: due.length ? onTime.length / due.length : null,
      sentAhead: a.promise.metShare,
      firstTime: a.quality.firstTimeRight,
      rework: per(a.accountability.rework.artwork + a.accountability.rework.copy),
      clientComments: per(a.feedback.clientSide),
      negative: scored ? a.feedback.sentiment.negative / scored : null,
    } as Record<string, number | null>,
  };
}

export function projectHealth(
  projectId: string,
  allPosts: APost[],
  events: AEvent[],
  versions: AVersion[],
  comments: AComment[],
  monthStart: Date,
  monthEnd: Date,
  now: Date,
  lead: (clientId: string) => number = () => 28,
): ProjectHealth {
  const inMonth = allPosts.filter((p) => plannedIn(p, monthStart, monthEnd));
  const mine = inMonth.filter((p) => p.projectId === projectId);
  const m = figures(mine, events, versions, comments, now, lead);
  const w = figures(inMonth, events, versions, comments, now, lead);
  const parts: HealthPart[] = PARTS.map((p) => {
    const value = mine.length ? m.values[p.key] : null;
    return { ...p, mine: value, average: w.values[p.key], score: partScore(value, w.values[p.key], p.better, p.kind) };
  });
  const counted = parts.filter((p) => p.score !== null);
  const weight = counted.reduce((n, p) => n + p.weight, 0);
  const score = weight ? Math.round(counted.reduce((n, p) => n + p.score! * p.weight, 0) / weight) : null;
  return { score, tone: toneOf(score), parts, planned: mine.length, due: m.due, onTime: m.onTimeCount };
}
