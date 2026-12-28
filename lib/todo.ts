import { bandOf, isSignedOff, STAGE } from "./stage-labels.ts";
import { calledOff, dueOf, finished, missingContent, onHold, type ClientFeedback, type HomePost, type PostContent } from "./home.ts";
import type { TeamRole } from "./team-roles.ts";

// The Dashboard's To Do (decided directly, 28 Dec 2026): the next step on
// each post, whose it is, and which comes first. Fixed rules, no AI: the
// same posts always give the same list. Pure functions; times the reader's.

export type TodoKind = "changes" | "reply" | "content" | "finish" | "check" | "chase" | "old";

export interface Teammate {
  name: string;
  role: TeamRole | null;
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

// Whose work each part is, by role type. Anything else is everyone's on it.
const ROLES: Record<"copy" | "artwork" | "chase", TeamRole[]> = {
  copy: ["content"],
  artwork: ["design", "production"],
  chase: ["account_management"],
};
const PART_TEXT = { copy: "Write the copy", artwork: "Add the artwork" };

// Its people with the role; everyone on it when none has it.
function whose(post: HomePost, team: Record<string, Teammate>, part?: keyof typeof ROLES): string[] {
  if (!part) return post.team_user_ids;
  const fit = post.team_user_ids.filter((id) => team[id]?.role && ROLES[part].includes(team[id].role));
  return fit.length ? fit : post.team_user_ids;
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

function nextStep(post: HomePost, said: ClientFeedback | undefined, input: TodoInput): Todo | null {
  const { content, sentAt, team, userId, now } = input;
  if (calledOff(post) || post.published_at) return null;
  const due = dueOf(post);
  const n = due ? daysTo(due, now) : null;
  const late = !!due && due < now && post.stage < STAGE.approved;
  const when = whenText(post, due, now);
  // Days to go, so tomorrow's before Friday's; long overdue counts no more
  // than a few days so.
  const base = n === null ? 10 : Math.min(10, Math.max(-3, n)) - (late && n === 0 ? 0.5 : 0);
  const make = (kind: TodoKind, text: string, score: number, more: Partial<Todo> = {}): Todo | null => {
    const todo = { post, kind, text, why: when, late, who: post.team_user_ids, score, ...more };
    return userId && !todo.who.includes(userId) ? null : todo;
  };
  const ago = said ? Math.max(0, daysTo(now, new Date(said.at))) : null;
  const old = late && n! < -OLD_DAYS;

  // Someone is waiting on an answer, even on an old post if they've only
  // just said it.
  if (said && !said.replied && (!old || ago! <= OLD_DAYS) && !post.exception)
    return make("reply", "Reply to the client", base - 3, { commentId: said.commentId, why: `They commented ${ago === 0 ? "today" : ago === 1 ? "yesterday" : `${days(ago!)} ago`} · ${when}` });
  if (finished(post) || onHold(post)) return null;
  if (old) return make("old", "Move it, cancel it or mark it live", n!);
  if (post.exception) return make("changes", post.exception === "rejected" ? "Rework it, the client rejected it" : "Make the client’s changes", base - 3, said ? { commentId: said.commentId } : {});

  if (bandOf(post.stage, null) === "review") {
    const at = sentAt[post.id];
    const waited = at ? Math.max(0, Math.floor((now.getTime() - new Date(at).getTime()) / DAY)) : null;
    const close = n !== null && n <= CHASE_CLOSE;
    if (!((waited ?? 0) >= CHASE_AFTER || (close && waited !== 0))) return null;
    return make("chase", "Chase the client for approval", base - Math.min(2, (waited ?? 0) / 5), {
      who: whose(post, team, "chase"),
      why: waited ? `With them for ${days(waited)} · ${when}` : when,
    });
  }

  const missing = missingContent(post, content[post.id]);
  const soon = n !== null && n <= SOON_DAYS;
  if (missing.length) {
    if (!soon) return null;
    // One person's list has only their own part of it.
    const parts = missing.filter((part) => !userId || whose(post, team, part).includes(userId));
    if (!parts.length) return null;
    return make("content", parts.length === 2 ? "Write the copy and add the artwork" : PART_TEXT[parts[0]], base - missing.length, {
      who: [...new Set(parts.flatMap((part) => whose(post, team, part)))],
    });
  }
  if (post.stage === STAGE.internal) return make("check", "Check it, then send it to the client", base);
  return soon ? make("finish", "Send it to Internal Review", base) : null;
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
