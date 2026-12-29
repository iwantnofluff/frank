import { bandOf, type Exception, isSignedOff, STAGE } from "./stage-labels.ts";
import { isCancelled } from "./client-report.ts";
import { expectedContent, postFormats, type FormatSizes } from "./formats.ts";

// Home (decided directly, 27 Dec 2026): what needs a person today, worked
// out from the posts they can see. Pure functions; times are the reader's.

export interface HomePost {
  id: string;
  name: string;
  format: string;
  formats: string[];
  sizes: FormatSizes;
  stage: number;
  exception: Exception | null;
  team_user_ids: string[];
  scheduled_at: string | null;
  due_on: string | null;
  publish_on: string | null;
  published_at: string | null;
  approved_at: string | null;
  artwork_removed_at: string | null;
  // Its status's name, and whether it hides the post.
  status_id: string | null;
  status: { label: string; hides_post: boolean } | null;
  project: {
    id: string;
    name: string;
    delivery: "scheduled" | "continuous";
    client: { id: string; name: string; logo_asset_id: string | null };
  };
}

export const NEXT_DAYS = 7;
const DAY = 86_400_000;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
// A plain date, at the end of its day.
const endOf = (day: string) => new Date(`${day}T23:59:59`);

// When its work is due, as Health reads it: its planned time, else (a
// Project's) its due date, else its planned day.
export function dueOf(p: Pick<HomePost, "scheduled_at" | "due_on" | "publish_on">): Date | null {
  if (p.scheduled_at) return new Date(p.scheduled_at);
  const day = p.due_on ?? p.publish_on;
  return day ? endOf(day) : null;
}

// When it goes out: its planned time, or a Project's planned day.
export function goesLive(p: Pick<HomePost, "scheduled_at" | "publish_on">): Date | null {
  if (p.scheduled_at) return new Date(p.scheduled_at);
  return p.publish_on ? endOf(p.publish_on) : null;
}

export const calledOff = (p: Pick<HomePost, "stage" | "status">) => isCancelled(p.stage, p.status);

// Nothing left to do on it: approved, live, or called off.
export const finished = (p: HomePost) => isSignedOff(p.stage) || !!p.published_at || calledOff(p);

export interface DuePosts {
  overdue: HomePost[];
  today: HomePost[];
  next: HomePost[];
}

const byDue = (a: HomePost, b: HomePost) => dueOf(a)!.getTime() - dueOf(b)!.getTime() || a.name.localeCompare(b.name);

// Unfinished posts by when they're due: past it (the most recent first),
// later today, and the next seven days after today.
export function duePosts(posts: HomePost[], now: Date): DuePosts {
  const tomorrow = addDays(now, 1);
  const end = addDays(now, 1 + NEXT_DAYS);
  const out: DuePosts = { overdue: [], today: [], next: [] };
  for (const p of posts) {
    const due = dueOf(p);
    if (!due || finished(p)) continue;
    if (due < now) out.overdue.push(p);
    else if (due < tomorrow) out.today.push(p);
    else if (due < end) out.next.push(p);
  }
  out.overdue.sort((a, b) => byDue(b, a));
  out.today.sort(byDue);
  out.next.sort(byDue);
  return out;
}

export interface WaitingPost {
  post: HomePost;
  // Whole days since it was sent; null when that isn't known.
  days: number | null;
}

// With the client, the longest wait first.
export function waitingPosts(posts: HomePost[], sentAt: Record<string, string | null>, now: Date): WaitingPost[] {
  return posts
    .filter((p) => bandOf(p.stage, p.exception) === "review" && !p.published_at && !calledOff(p))
    .map((post) => {
      const at = sentAt[post.id];
      return { post, days: at ? Math.max(0, Math.floor((now.getTime() - new Date(at).getTime()) / DAY)) : null };
    })
    .sort((a, b) => (b.days ?? -1) - (a.days ?? -1) || a.post.name.localeCompare(b.post.name));
}

export function averageWait(waiting: WaitingPost[]): number | null {
  const known = waiting.flatMap((w) => (w.days === null ? [] : [w.days]));
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
}

// Of a month's posts due by now, how many were approved by their date, as
// Health counts them; and the ones that weren't.
export function onTime(posts: HomePost[], month: Date, now: Date): { due: number; share: number | null; missed: HomePost[] } {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const due = posts.filter((p) => {
    const at = dueOf(p);
    return !!at && !calledOff(p) && at >= start && at < end && at <= now;
  });
  const missed = due.filter((p) => !(isSignedOff(p.stage) && p.approved_at && new Date(p.approved_at) <= dueOf(p)!));
  missed.sort((a, b) => byDue(b, a));
  return { due: due.length, share: due.length ? (due.length - missed.length) / due.length : null, missed };
}

// The next seven days, today first, with what goes out on each.
export function weekAhead(posts: HomePost[], now: Date): { day: Date; posts: HomePost[] }[] {
  const days = Array.from({ length: NEXT_DAYS }, (_, i) => ({ day: addDays(now, i), posts: [] as HomePost[] }));
  for (const p of posts) {
    const at = goesLive(p);
    if (!at || calledOff(p)) continue;
    const slot = days.find((d) => startOfDay(at).getTime() === d.day.getTime());
    slot?.posts.push(p);
  }
  for (const d of days) d.posts.sort((a, b) => goesLive(a)!.getTime() - goesLive(b)!.getTime() || a.name.localeCompare(b.name));
  return days;
}

// What a post has so far (dashboard_post_content, phase252).
export interface PostContent {
  artwork: boolean;
  copy: boolean;
  // A Review type's (a website's), never missing.
  copyOptional: boolean;
  // Whether its concept is written, and the comments still open on it, by
  // what they're about where that's known (phase258).
  concept?: boolean;
  comments?: { all: number; copy: number; artwork: number };
}

// What its formats call for and it hasn't got, as the tables' Pending.
export function missingContent(p: Pick<HomePost, "format" | "formats">, has: PostContent | undefined): ("artwork" | "copy")[] {
  if (!has) return [];
  const wants = expectedContent(postFormats(p));
  return [...(wants.artwork && !has.artwork ? (["artwork"] as const) : []), ...(wants.copy && !has.copy && !has.copyOptional ? (["copy"] as const) : [])];
}

export const missingText = (missing: ("artwork" | "copy")[]) => (missing.length ? `No ${missing.join(" or ")} yet` : null);

// Due later today or in the next seven days with artwork or copy missing,
// the soonest first. An overdue one is in its own list already.
export function needsAttention(due: DuePosts, content: Record<string, PostContent>): HomePost[] {
  return [...due.today, ...due.next].filter((p) => missingContent(p, content[p.id]).length > 0);
}

export const onHold = (p: Pick<HomePost, "status">) => /^\s*(on\s+)?hold\b/i.test(p.status?.label ?? "");

// In Internal Review and not on hold, the soonest due first; with no date,
// last.
export function readyToCheck(posts: HomePost[]): HomePost[] {
  const when = (p: HomePost) => dueOf(p)?.getTime() ?? Infinity;
  return posts
    .filter((p) => p.stage === STAGE.internal && !p.exception && !finished(p) && !onHold(p))
    .sort((a, b) => (when(a) === when(b) ? a.name.localeCompare(b.name) : when(a) - when(b)));
}

// The client's words on a post, in a thread not resolved yet
// (open_client_feedback, phase252).
export interface ClientFeedback {
  commentId: string;
  postId: string;
  body: string;
  at: string;
  who: string | null;
  // Whoever on the team logged it for the client, and where it came from.
  loggedBy: string | null;
  source: string | null;
  replied: boolean;
}

export type FeedbackSortKey = "reply" | "date" | "client";
export interface FeedbackSort {
  key: FeedbackSortKey;
  dir: "asc" | "desc";
}
export const FEEDBACK_SORT: FeedbackSort = { key: "reply", dir: "asc" };
// Sort's rows, as the tables': each way round, short and in full.
export const FEEDBACK_SORTS: { key: FeedbackSortKey; label: string; short: [string, string]; names: [string, string] }[] = [
  { key: "reply", label: "Reply", short: ["Needed", "Replied"], names: ["Needs a reply first", "Replied first"] },
  { key: "date", label: "Date", short: ["Oldest", "Newest"], names: ["Oldest first", "Newest first"] },
  { key: "client", label: "Client", short: ["A–Z", "Z–A"], names: ["A to Z", "Z to A"] },
];

// On these posts, by whether the team has answered, by when, or by client;
// the oldest first within each.
export function feedbackOn(posts: HomePost[], feedback: ClientFeedback[], { key, dir }: FeedbackSort = FEEDBACK_SORT): { post: HomePost; said: ClientFeedback }[] {
  const byId = new Map(posts.filter((p) => !calledOff(p)).map((p) => [p.id, p]));
  const flip = dir === "asc" ? 1 : -1;
  return feedback
    .flatMap((said) => {
      const post = byId.get(said.postId);
      return post ? [{ post, said }] : [];
    })
    .sort((a, b) => {
      const older = new Date(a.said.at).getTime() - new Date(b.said.at).getTime();
      if (key === "date") return flip * older;
      if (key === "client") return flip * a.post.project.client.name.localeCompare(b.post.project.client.name) || older;
      return flip * (Number(a.said.replied) - Number(b.said.replied)) || older;
    });
}

// A project, for the list of yours or everyone's.
export interface HomeProject {
  id: string;
  name: string;
  delivery: "scheduled" | "continuous";
  client: { id: string; name: string; logo_asset_id: string | null; accent_colour: string | null };
}

export const mine = (posts: HomePost[], userId: string) => posts.filter((p) => p.team_user_ids.includes(userId));
