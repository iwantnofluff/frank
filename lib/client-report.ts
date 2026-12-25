import { STAGE } from "./stage-labels.ts";
import { BASE_DAYS, cleanFigures, figuresOf, type DatedPost, type Figures } from "./post-results.ts";

// A client's Report (decided directly, 25 Dec 2026): what was delivered in
// a period, what's waiting on the client, what's next, and how their
// Instagram grew. Pure functions over rows the whole team can read, each
// unit-tested (lib/client-report.test.ts). Nothing about the team's own
// pace or rework: this is a page to share on a call.

export interface RProject {
  id: string;
  name: string;
  type: string | null;
  delivery: "scheduled" | "continuous";
  archived: boolean;
}
export interface RPost {
  id: string;
  name: string;
  projectId: string;
  format: string | null;
  stage: number;
  exception: string | null;
  approvedAt: string | null;
  scheduledAt: string | null;
  dueOn: string | null;
  liveAt: string | null;
  permalink: string | null;
  // How it did (phase239): Instagram's, when they were read, and typed in.
  read: Figures;
  readAt: string | null;
  typed: Figures;
  analysis: string;
}

// A post as the Report reads it, on the page and on the server alike.
export const REPORT_POST_SELECT =
  "id, name, project_id, format, formats, stage, exception, approved_at, scheduled_at, due_on, post_live_dates(live_at, permalink, figures, figures_at), post_results(typed, analysis)";

export function toReportPost(c: Record<string, unknown>): RPost {
  // One of each a post, so the database gives them on their own, not in a
  // list.
  const live = c.post_live_dates as { live_at: string; permalink: string | null; figures: unknown; figures_at: string | null } | null;
  const results = c.post_results as { typed: unknown; analysis: string } | null;
  return {
    id: c.id as string,
    name: c.name as string,
    projectId: c.project_id as string,
    format: (c.formats as string[] | null)?.[0] ?? (c.format as string | null),
    stage: c.stage as number,
    exception: c.exception as string | null,
    approvedAt: c.approved_at as string | null,
    scheduledAt: c.scheduled_at as string | null,
    dueOn: c.due_on as string | null,
    liveAt: live?.live_at ?? null,
    permalink: live?.permalink ?? null,
    read: cleanFigures(live?.figures),
    readAt: live?.figures_at ?? null,
    typed: cleanFigures(results?.typed),
    analysis: results?.analysis ?? "",
  };
}
export interface DailyCount {
  on: string; // YYYY-MM-DD
  followers: number;
}

export interface Period {
  since: Date;
  until: Date;
  // The stretch before it, of the same length, or the month before.
  prevSince: Date;
  prevLabel: string;
  // A calendar month, which a contract's posts a month can be set against.
  month: boolean;
}

export const ROLLING = [
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
  { id: "365", label: "Last 12 months", days: 365 },
] as const;

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthName = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

// "30", or a month as "m:2026-12", in the viewer's own time.
export function periodOf(id: string, now: Date): Period {
  if (id.startsWith("m:")) {
    const [y, m] = id.slice(2).split("-").map(Number);
    const prevSince = new Date(y, m - 2, 1);
    return { since: new Date(y, m - 1, 1), until: new Date(y, m, 1), prevSince, prevLabel: `in ${monthName(prevSince)}`, month: true };
  }
  const days = ROLLING.find((r) => r.id === id)?.days ?? 30;
  const since = new Date(now.getTime() - days * DAY_MS);
  return {
    since,
    until: now,
    prevSince: new Date(since.getTime() - days * DAY_MS),
    prevLabel: days === 365 ? "in the 12 months before" : `in the ${days} days before`,
    month: false,
  };
}

// Every month from the first piece of work to this one, newest first.
export function monthOptions(first: string | null, now: Date): { id: string; label: string }[] {
  const start = first ? new Date(first) : now;
  const out: { id: string; label: string }[] = [];
  for (let d = new Date(now.getFullYear(), now.getMonth(), 1); ; d = new Date(d.getFullYear(), d.getMonth() - 1, 1)) {
    out.push({ id: `m:${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: monthName(d) });
    if (d <= start || out.length >= 60) return out;
  }
}

// When a piece of work was delivered: a planner's post on the day it went
// live (its planned day until that's known), once approved; any other
// project's on the day it was approved. Null while it hasn't been.
export function deliveredAt(post: RPost, delivery: RProject["delivery"], now: Date): Date | null {
  if (post.stage < STAGE.approved) return null;
  const on = delivery === "continuous" ? post.approvedAt : (post.liveAt ?? post.scheduledAt);
  if (!on) return null;
  const d = new Date(on);
  return d <= now ? d : null;
}

// The day it's planned for; a due date holds no time, so it's midday there.
export function plannedAt(post: RPost, delivery: RProject["delivery"]): Date | null {
  if (delivery === "continuous") return post.dueOn ? new Date(`${post.dueOn}T12:00:00`) : null;
  return post.scheduledAt ? new Date(post.scheduledAt) : null;
}

export interface Item {
  post: RPost;
  project: RProject;
  at: Date | null;
}
export interface Report {
  delivered: Item[]; // newest first
  deliveredBefore: number;
  // Planners' posts alone, as a contract counts them.
  deliveredPosts: number;
  byFormat: { format: string | null; count: number }[];
  waiting: Item[]; // the soonest first, undated last
  next: Item[]; // soonest first
}

export const NEXT_DAYS = 30;

export function buildReport(projects: RProject[], posts: RPost[], period: Period, now: Date): Report {
  const projectOf = new Map(projects.map((p) => [p.id, p]));
  const own = posts.flatMap((post) => {
    const project = projectOf.get(post.projectId);
    return project ? [{ post, project }] : [];
  });
  const done = own.flatMap(({ post, project }) => {
    const at = deliveredAt(post, project.delivery, now);
    return at ? [{ post, project, at }] : [];
  });
  const delivered = done.filter((d) => d.at >= period.since && d.at < period.until).sort((a, b) => b.at.getTime() - a.at.getTime());
  const formats = new Map<string | null, number>();
  for (const d of delivered) formats.set(d.post.format, (formats.get(d.post.format) ?? 0) + 1);
  // Work still going on: not an archived project's.
  const open = own.filter(({ project }) => !project.archived).map(({ post, project }) => ({ post, project, at: plannedAt(post, project.delivery) }));
  const soonest = (a: Item, b: Item) => (a.at?.getTime() ?? Infinity) - (b.at?.getTime() ?? Infinity) || a.post.name.localeCompare(b.post.name);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const horizon = new Date(now.getTime() + NEXT_DAYS * DAY_MS);
  return {
    delivered,
    deliveredBefore: done.filter((d) => d.at >= period.prevSince && d.at < period.since).length,
    deliveredPosts: delivered.filter((d) => d.project.delivery === "scheduled").length,
    byFormat: [...formats].map(([format, count]) => ({ format, count })).sort((a, b) => b.count - a.count),
    // Changes asked for put it back with the team.
    waiting: open.filter(({ post }) => post.stage === STAGE.review && !post.exception).sort(soonest),
    next: open
      .filter(({ post, project, at }) => {
        if (!at || at > horizon || post.stage === STAGE.live) return false;
        // A planner's from now; other work's all of today. Finished work
        // that isn't posted anywhere isn't still to come.
        return project.delivery === "scheduled" ? at > now : at >= today && post.stage < STAGE.approved;
      })
      .sort(soonest),
  };
}

// Whether Instagram belongs in the report: some of this work is a Social
// Media planner's, or a planner's with no type chosen. (Workspaces name
// their own types.)
export function showsInstagram(projects: RProject[]): boolean {
  return projects.some((p) => p.delivery === "scheduled" && (!p.type || /social/i.test(p.type)));
}

export interface Growth {
  readings: DailyCount[]; // the period's, from the one it's counted from
  from: DailyCount;
  to: DailyCount;
  change: number;
}

// Followers over the period: from the last reading on or before it began,
// or the first since; to the last within it. Null without two days to
// compare.
export function growthIn(counts: DailyCount[], period: Period): Growth | null {
  const since = dayKey(period.since);
  // A month ends the day before its `until`; a rolling period is to today.
  const last = dayKey(new Date(period.until.getTime() - 1));
  const upTo = counts.filter((c) => c.on <= last).sort((a, b) => a.on.localeCompare(b.on));
  const before = upTo.filter((c) => c.on <= since).at(-1);
  const readings = upTo.filter((c) => c.on > since || c === before);
  if (readings.length < 2) return null;
  const from = readings[0];
  const to = readings[readings.length - 1];
  return { readings, from, to, change: to.followers - from.followers };
}

// What the Report shows, said as plain facts for Frank to draw insights
// from: every sum is done here, none by the model.
export function reportFacts(input: {
  report: Report;
  period: Period;
  growth: Growth | null;
  contract: number | null;
  now: Date;
  // A day in the reader's own time, for a server in another.
  day?: (d: Date) => string;
}): string[] {
  const { report: r, period, growth, contract, now } = input;
  const day = input.day ?? ((d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }));
  const names = (items: Item[]) => items.slice(0, 5).map((i) => i.post.name).join(", ") + (items.length > 5 ? " and others" : "");
  const facts = [`Delivered: ${r.delivered.length}, against ${r.deliveredBefore} in the period before.`];
  if (contract !== null && period.month) {
    facts.push(`Contract: ${contract} posts a month; ${r.deliveredPosts} have gone out${now < period.until ? ", with the month not over" : ""}.`);
  }
  const projects = new Map<string, number>();
  for (const d of r.delivered) projects.set(d.project.name, (projects.get(d.project.name) ?? 0) + 1);
  if (projects.size > 1) facts.push(`By project: ${[...projects].map(([name, n]) => `${name} ${n}`).join(", ")}.`);
  const late = r.waiting.filter((w) => w.at && w.at < now);
  facts.push(r.waiting.length ? `Waiting on the client now: ${r.waiting.length} (${names(r.waiting)}).` : "Nothing is waiting on the client now.");
  if (late.length) facts.push(`Past the planned date while waiting: ${late.map((w) => `${w.post.name}, planned for ${day(w.at!)}`).slice(0, 5).join("; ")}.`);
  facts.push(`Planned for the next ${NEXT_DAYS} days: ${r.next.length}${r.next.length ? ` (${names(r.next)})` : ""}.`);
  if (growth) facts.push(`Instagram followers: ${growth.from.followers} on ${growth.from.on}, ${growth.to.followers} on ${growth.to.on}, a change of ${growth.change}.`);
  return facts;
}

// The planner posts that have gone out, whichever project is picked, for the
// averages.
export function outPosts(projects: RProject[], posts: RPost[], now: Date): DatedPost[] {
  const planners = new Set(projects.filter((p) => p.delivery === "scheduled").map((p) => p.id));
  return posts.flatMap((p) => {
    const at = planners.has(p.projectId) ? deliveredAt(p, "scheduled", now) : null;
    return at ? [{ id: p.id, at, format: p.format, figures: figuresOf(p) }] : [];
  });
}

// What generating it asks of Frank: Insights always, and what to do next
// once two of the period's posts have figures to go by. None with nothing
// to write about.
export function requestsFor(r: Report): 0 | 1 | 2 {
  if (!r.delivered.length && !r.waiting.length) return 0;
  return r.delivered.filter((d) => d.project.delivery === "scheduled" && Object.keys(figuresOf(d.post)).length).length >= 2 ? 2 : 1;
}

export const isPeriodId = (id: unknown): id is string => typeof id === "string" && /^(30|90|365|m:\d{4}-(0[1-9]|1[0-2]))$/.test(id);

// A generated Report's figures as they were (phase241): the same rows the
// page draws from, so a kept one is drawn by the same code.
export interface Snapshot {
  now: string;
  since: string;
  until: string;
  prevSince: string;
  projects: RProject[];
  posts: RPost[];
  followers: DailyCount[];
  username: string | null;
  contract: number | null;
  captions: Record<string, string>;
}

// Only the posts a Report over this period draws: what it lists, what it
// compares with, and what its averages are worked out from. A Report on one
// project keeps the others' figures for the averages, but not what they
// are: not everyone who can open it can see those projects.
export function workFor(projects: RProject[], posts: RPost[], scope: string, period: Period, now: Date): Pick<Snapshot, "projects" | "posts"> {
  const own = scope ? projects.filter((p) => p.id === scope) : projects;
  const r = buildReport(own, posts, period, now);
  const keep = new Set([...r.delivered, ...r.waiting, ...r.next].map((i) => i.post.id));
  const base = period.since.getTime() - BASE_DAYS * DAY_MS;
  for (const o of outPosts(projects, posts, now)) if (o.at.getTime() >= base && o.at < period.until) keep.add(o.id);
  const delivery = new Map(own.map((p) => [p.id, p.delivery]));
  const kept = posts.filter((p) => {
    if (keep.has(p.id)) return true;
    const d = delivery.get(p.projectId);
    const at = d && deliveredAt(p, d, now);
    return !!at && at >= period.prevSince && at < period.since;
  });
  return {
    projects: projects.map((p) => (delivery.has(p.id) ? p : { ...p, name: "" })),
    posts: kept.map((p) => (delivery.has(p.projectId) ? p : { ...p, name: "", analysis: "", permalink: null })),
  };
}

// A kept Report once its Instagram data has to go (Meta's removal and
// deletion requests): what the agency planned and typed in stays.
export function withoutInstagram(s: Snapshot): Snapshot {
  return {
    ...s,
    username: null,
    followers: [],
    posts: s.posts.map((p) => (p.readAt || p.permalink ? { ...p, read: {}, readAt: null, liveAt: null, permalink: null, analysis: "" } : p)),
  };
}

// Round numbers for a chart's axis, from at or under the lowest to at or
// over the highest.
export function axisTicks(min: number, max: number): number[] {
  const span = Math.max(max - min, 4);
  const rough = span / 3;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].find((s) => s * mag >= rough)! * mag);
  const low = Math.max(0, Math.floor(min / step) * step);
  const ticks = [low];
  while (ticks[ticks.length - 1] < max || ticks.length < 3) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}
