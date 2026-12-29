import { bandOf, isSignedOff, STAGE } from "./stage-labels.ts";
import { calledOff, dueOf, finished, missingContent, onHold, type ClientFeedback, type HomePost, type PostContent } from "./home.ts";
import { formatKind, hasVideoFormat, postFormats } from "./formats.ts";
import type { TeamRole } from "./team-roles.ts";

// The Dashboard's To Do (decided directly, 28 Dec 2026): the next step on
// each post, whose it is by the position they hold (29 Dec 2026), and
// which comes first. Fixed rules, no AI: the
// same posts always give the same list. Pure functions; times the reader's.

export type TodoKind = "changes" | "reply" | "comments" | "concept" | "content" | "finish" | "check" | "send" | "chase" | "old";

export interface Teammate {
  name: string;
  role: TeamRole | null;
  // Leads the people of their role type (phase258).
  lead?: boolean;
}

export interface Todo {
  post: HomePost;
  kind: TodoKind;
  text: string;
  // Why it's here, and where it is in the list.
  why: string;
  late: boolean;
  // Whose it is, of the post's own people.
  who: string[];
  // Shown to a lead who isn't doing it themselves.
  leading?: boolean;
  // The comment to answer.
  commentId?: string;
  score: number;
}

export interface TodoInput {
  posts: HomePost[];
  feedback: ClientFeedback[];
  content: Record<string, PostContent>;
  sentAt: Record<string, string | null>;
  team: Record<string, Teammate>;
  // One person's list, or everyone's.
  userId: string | null;
  now: Date;
}

const DAY = 86_400_000;
// This long past its date, a post needs sorting out, not working on.
export const OLD_DAYS = 14;
// Work on what's due this soon.
const SOON_DAYS = 7;
// A client has had long enough, or its date is close.
const CHASE_AFTER = 3;
const CHASE_CLOSE = 2;

// This many comments still open and a post is probably the urgent one
// (direct instruction, 29 Dec 2026).
export const BUSY = 5;
// A concept is wanted sooner than the work made from it.
const CONCEPT_DAYS = 14;

// The positions with steps of their own, so with something to lead.
export const LEAD_ROLES: readonly TeamRole[] = ["account_management", "strategy", "content", "design", "production"];

// Whose work each part is, by role type (decided directly, 29 Dec 2026): a
// video is Production's and anything still Design's; either of them when
// the one it wants isn't on the post.
type Part = "copy" | "artwork" | "client";
export function makers(post: Pick<HomePost, "format" | "formats">): TeamRole[] {
  const kinds = postFormats(post).map(formatKind);
  return [...(kinds.some((k) => k !== "video") ? (["design"] as const) : []), ...(kinds.some((k) => k !== "static") ? (["production"] as const) : [])];
}
const rolesOf = (post: HomePost, part: Part): TeamRole[] => (part === "copy" ? ["content"] : part === "client" ? ["account_management"] : makers(post));

function withRole(post: HomePost, team: Record<string, Teammate>, roles: TeamRole[]): string[] {
  return post.team_user_ids.filter((id) => team[id]?.role && roles.includes(team[id].role));
}
// Its people with the role; everyone on it when none has it.
function whose(post: HomePost, team: Record<string, Teammate>, part: Part): string[] {
  const fit = withRole(post, team, rolesOf(post, part));
  if (fit.length) return fit;
  const near = part === "artwork" ? withRole(post, team, ["design", "production"]) : [];
  return near.length ? near : post.team_user_ids;
}
// Everyone on it whose position has no steps of its own here: they see the
// steps that aren't one person's craft.
const others = (post: HomePost, team: Record<string, Teammate>) =>
  post.team_user_ids.filter((id) => !team[id]?.role || ["marketing", "leadership", "strategy", "other"].includes(team[id].role));

// The part a status is about: "Internal QC (Copy)", "In Progress (Creative)".
function partOfStatus(post: HomePost): "copy" | "artwork" | null {
  const label = post.status?.label ?? "";
  const copy = /\b(copy|content)\b/i.test(label);
  const artwork = /\b(creative|design|artwork|video)\b/i.test(label);
  return copy === artwork ? null : copy ? "copy" : "artwork";
}

const dayOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const daysTo = (d: Date, now: Date) => Math.round((dayOf(d) - dayOf(now)) / DAY);
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

function whenText(post: HomePost, due: Date | null, now: Date): string {
  if (!due) return "No date";
  const n = daysTo(due, now);
  const approved = isSignedOff(post.stage);
  if (approved && due < now) return "Approved";
  const word = approved ? "Goes live" : "Due";
  if (due < now) return n < 0 ? `${days(-n)} overdue` : "Overdue since earlier today";
  if (n === 0) return `${word} today`;
  if (n === 1) return `${word} tomorrow`;
  return `${word} ${due.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}`;
}

// The first of a post's steps that's this person's; on Everyone's, the first.
function nextStep(post: HomePost, said: ClientFeedback | undefined, input: TodoInput): Todo | null {
  const { userId, team } = input;
  const steps = stepsOn(post, said, input);
  if (!userId) return steps[0]?.todo ?? null;
  const me = team[userId];
  for (const { todo, roles, always } of steps) {
    if (todo.who.includes(userId)) return todo;
    // A lead sees what needs their eye, on any post: checks, busy comments
    // and anything late. The writing and making stay with the team.
    if (me?.lead && me.role && roles.includes(me.role) && (always || todo.late)) return { ...todo, leading: true };
  }
  return null;
}

interface Step {
  todo: Todo;
  // Whose position it is, for a lead who isn't on the post.
  roles: TeamRole[];
  // A lead's to see before it's late.
  always: boolean;
}

// Every step a post needs now, in the order they matter.
function stepsOn(post: HomePost, said: ClientFeedback | undefined, input: TodoInput): Step[] {
  const { content, sentAt, team, userId, now } = input;
  if (calledOff(post) || post.published_at) return [];
  const has = content[post.id];
  const due = dueOf(post);
  const n = due ? daysTo(due, now) : null;
  const late = !!due && due < now && post.stage < STAGE.approved;
  const when = whenText(post, due, now);
  const open = has?.comments?.all ?? 0;
  const busy = open >= BUSY;
  // Days to go, so tomorrow's before Friday's; long overdue counts no more
  // than a few days so. A lot of comments brings it up as a waiting client
  // does, the more the higher.
  const base = (n === null ? 10 : Math.min(10, Math.max(-3, n))) - (late && n === 0 ? 0.5 : 0) - (busy ? Math.min(3, 1.5 + (open - BUSY) / 4) : 0);
  const steps: Step[] = [];
  const add = (kind: TodoKind, text: string, score: number, who: string[], roles: TeamRole[], more: Partial<Todo> & { always?: boolean } = {}) => {
    const { always = false, why = when, ...rest } = more;
    const many = busy && kind !== "comments" ? `${open} open comments · ` : "";
    steps.push({ todo: { post, kind, text, why: many + why, late, who: [...new Set(who)], score, ...rest }, roles, always });
  };
  const ago = said ? Math.max(0, daysTo(now, new Date(said.at))) : null;
  const old = late && n! < -OLD_DAYS;

  // What its open comments are about: the copy, the artwork, or either.
  const about = has?.comments;
  const known = (["copy", "artwork"] as const).filter((part) => (about?.[part] ?? 0) > 0);
  const vague = !about || about.all > about.copy + about.artwork;
  const parts: ("copy" | "artwork")[] = vague || !known.length ? ["copy", "artwork"] : known;
  const theirs = (list: Part[]) => list.flatMap((part) => whose(post, team, part));
  const positions = (list: Part[]) => list.flatMap((part) => rolesOf(post, part));
  const rest = others(post, team);

  // Someone is waiting on an answer, even on an old post if they've only
  // just said it.
  if (said && !said.replied && (!old || ago! <= OLD_DAYS) && !post.exception)
    add("reply", "Reply to the client", base - 3, [...whose(post, team, "client"), ...known.flatMap((part) => withRole(post, team, rolesOf(post, part))), ...rest], ["account_management", ...positions(known)], {
      commentId: said.commentId,
      why: `They commented ${ago === 0 ? "today" : ago === 1 ? "yesterday" : `${days(ago!)} ago`} · ${when}`,
      always: busy,
    });
  if (finished(post) || onHold(post)) return steps;
  if (old) {
    add("old", "Move it, cancel it or mark it live", n!, post.team_user_ids, []);
    return steps;
  }
  if (post.exception) {
    add("changes", post.exception === "rejected" ? "Rework it, the client rejected it" : "Make the client’s changes", base - 3, [...theirs(parts), ...rest], positions(parts), {
      ...(said ? { commentId: said.commentId } : {}),
      always: busy,
    });
    return steps;
  }
  if (busy) add("comments", `Work through ${open} open comments`, base, [...theirs(parts), ...rest], positions(parts), { always: true });

  if (bandOf(post.stage, null) === "review") {
    // A client who has just commented isn't chased.
    if (said && !said.replied) return steps;
    const at = sentAt[post.id];
    const waited = at ? Math.max(0, Math.floor((now.getTime() - new Date(at).getTime()) / DAY)) : null;
    const close = n !== null && n <= CHASE_CLOSE;
    if ((waited ?? 0) >= CHASE_AFTER || (close && waited !== 0))
      add("chase", "Chase the client for approval", base - Math.min(2, (waited ?? 0) / 5), whose(post, team, "client"), ["account_management"], {
        why: waited ? `With them for ${days(waited)} · ${when}` : when,
      });
    return steps;
  }

  if (post.stage === STAGE.concept && has && has.concept !== undefined && !has.copyOptional && n !== null && n <= CONCEPT_DAYS) {
    if (!has.concept) add("concept", "Write the concept", base - 1, whose(post, team, "copy"), ["content"]);
    else add("concept", "Check the concept, then approve it", base, [...whose(post, team, "copy"), ...rest], ["content", "strategy"], { always: true });
  }

  const art = hasVideoFormat(postFormats(post)) ? "video" : "artwork";
  const missing = missingContent(post, has);
  const soon = n !== null && n <= SOON_DAYS;
  if (missing.length) {
    if (!soon) return steps;
    const step = (list: ("copy" | "artwork")[]) =>
      add("content", list.length === 2 ? `Write the copy and add the ${art}` : list[0] === "copy" ? "Write the copy" : `Add the ${art}`, base - missing.length, theirs(list), positions(list));
    // One person's list has only their own part of it.
    const mine = userId ? missing.filter((part) => whose(post, team, part).includes(userId)) : missing;
    if (mine.length) step(mine);
    else missing.forEach((part) => step([part]));
    return steps;
  }
  const part = partOfStatus(post);
  const doing: ("copy" | "artwork")[] = part ? [part] : ["copy", "artwork"];
  if (post.stage === STAGE.internal) {
    add("check", part === "copy" ? "Check the copy" : part ? `Check the ${art}` : "Check it, then send it to the client", base, [...theirs(doing), ...rest], positions(doing), { always: true });
    if (part !== "copy" && soon) add("send", "Send it to the client once it’s checked", base, whose(post, team, "client"), ["account_management"]);
  } else if (soon) add("finish", "Send it to Internal Review", base, [...theirs(doing), ...rest], positions(doing));
  return steps;
}

// Each post's next step, the most urgent first; and the ones long past
// their date, apart, the most recent first.
export function todoList(input: TodoInput): { todo: Todo[]; old: Todo[] } {
  // The oldest comment nobody has answered, else any still open.
  const said = new Map<string, ClientFeedback>();
  for (const f of [...input.feedback].sort((a, b) => Number(a.replied) - Number(b.replied) || a.at.localeCompare(b.at))) if (!said.has(f.postId)) said.set(f.postId, f);
  const all = input.posts.flatMap((p) => nextStep(p, said.get(p.id), input) ?? []);
  const when = (t: Todo) => dueOf(t.post)?.getTime() ?? Infinity;
  const byName = (a: Todo, b: Todo) => a.post.name.localeCompare(b.post.name);
  return {
    todo: all.filter((t) => t.kind !== "old").sort((a, b) => a.score - b.score || (when(a) === when(b) ? byName(a, b) : when(a) - when(b))),
    old: all.filter((t) => t.kind === "old").sort((a, b) => when(b) - when(a) || byName(a, b)),
  };
}

// Put off until tomorrow (todo_put_off, phase253), by post and kind.
export interface PutOff {
  creative_id: string;
  kind: TodoKind;
  until: string;
}
export const isPutOff = (t: Todo, list: PutOff[], now: Date) => list.some((p) => p.creative_id === t.post.id && p.kind === t.kind && new Date(p.until) > now);
export const tomorrow = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
