import { STAGE, stageLabel } from "../stage-labels.ts";
import { formatById } from "../formats.ts";
import { isOverdue, isPastDue, isLive } from "../post-live.ts";
import { computeAnalytics, groupAnalytics, type AComment, type AEvent, type APost, type AVersion, type GroupRow } from "../analytics.ts";

// Ask Frank about the workspace's own data (decided directly, 7 Dec 2026):
// what the person asking can see, read through their own session, written
// out compactly for the model, one line a row. Pure, so it's tested
// without a database (workspace-facts.test.ts); load-workspace-facts.ts
// reads the rows.
//
// Then (direct instruction, the same day): who did the work and who
// commented, and, for the posts a question is about, their captions and
// comments word for word, within DETAIL_CHARS (decided directly: about
// $0.15 a question on Opus 5.5); and for Owners and Admins, Analytics'
// own figures (lib/analytics.ts), as its page shows them.

export interface FactsClient {
  id: string;
  name: string;
  industry: string | null;
  created_at: string;
  archived_at: string | null;
  is_sample?: boolean | null;
}
export interface FactsProject {
  id: string;
  client_id: string;
  name: string;
  delivery: "scheduled" | "continuous";
  type: string | null;
  due_on: string | null;
  folder_id: string | null;
  created_at: string;
  archived_at: string | null;
}
export interface FactsPost {
  id: string;
  project_id: string;
  name: string;
  format: string | null;
  formats: string[] | null;
  stage: number;
  status_id: string | null;
  scheduled_at: string | null;
  due_on: string | null;
  publish_on: string | null;
  created_at: string;
  approved_at: string | null;
  archived_at: string | null;
  lead_user_id?: string | null;
  team_user_ids?: string[] | null;
  created_by?: string | null;
}
export interface FactsComment {
  creative_id: string;
  resolved_at: string | null;
  // Resolved without being done (phase254), and why.
  closed?: boolean | null;
  closed_reason?: string | null;
  parent_id?: string | null;
  author_id?: string | null;
  guest_name?: string | null;
  body?: string | null;
  created_at?: string;
  visibility?: string | null;
  // The team logging what the client said (phase149).
  for_client?: boolean | null;
  issue_category?: string | null;
  sentiment?: "positive" | "neutral" | "negative" | null;
}
// A post's latest copy: its fields (caption, hook, alt…) and slide text.
export interface FactsCopy {
  version_no: number;
  fields: Record<string, unknown> | null;
  slide_text: string[] | null;
}
export interface FactsInput {
  clients: FactsClient[];
  projects: FactsProject[];
  folders: { id: string; name: string }[];
  statuses: { id: string; label: string }[];
  posts: FactsPost[];
  // Artwork versions: each post's, when uploaded.
  versions: { creative_id: string; created_at: string }[];
  // Copy versions: each post's, when saved.
  copyVersions?: { creative_id: string; created_at: string }[];
  // Comments, not deleted.
  comments: FactsComment[];
  // People by id: the agency's team, and each client's own.
  people?: { id: string; name: string; side: "team" | "client" }[];
  // The latest copy of the posts picked for detail (pickDetailPosts).
  copy?: Record<string, FactsCopy>;
  // Stage moves, for Analytics: Owners and Admins only (null: not given).
  events?: AEvent[] | null;
  // Each client's "made ahead" promise in days (28 unless set).
  leadDays?: Record<string, number>;
  // More posts than were sent: the oldest left out.
  postsLeftOut: number;
}

// The most posts sent, newest first: enough for most workspaces' every
// post, small enough for any model's window.
export const MAX_POSTS = 1500;
// Captions and comments, word for word, for about 150 to 200 posts.
export const DETAIL_CHARS = 120_000;
// A caption's or a comment's longest, in detail.
const COPY_CHARS = 1500;
const COMMENT_CHARS = 500;
// What a post's copy is taken to come to, before it's read.
const COPY_GUESS = 700;

// A time in the asker's own time zone, to the minute: "2026-12-07 14:05".
export function localTime(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

// A row's cells, "|" between; a cell's own "|" and line breaks kept out.
const row = (cells: (string | number | null | undefined)[]) =>
  cells.map((c) => (c === null || c === undefined || c === "" ? "-" : String(c).replace(/\s*[|\n\r]+\s*/g, " ").trim())).join("|");
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

// When a post last had something happen: added, a version, a comment.
function lastActivity(input: FactsInput): Map<string, string> {
  const at = new Map(input.posts.map((p) => [p.id, p.created_at]));
  const bump = (id: string, t: string | undefined) => {
    const was = at.get(id);
    if (t && was !== undefined && t > was) at.set(id, t);
  };
  for (const v of input.versions) bump(v.creative_id, v.created_at);
  for (const v of input.copyVersions ?? []) bump(v.creative_id, v.created_at);
  for (const c of input.comments) bump(c.creative_id, c.created_at);
  return at;
}

// The posts whose captions and comments Frank reads word for word: those
// the question (and the conversation) names, by client, project or post,
// else every post, the most recently active first, until DETAIL_CHARS.
export function pickDetailPosts(input: FactsInput, asked: string, budget = DETAIL_CHARS): string[] {
  const text = asked.toLowerCase();
  const named = (name: string) => name.trim().length >= 3 && text.includes(name.trim().toLowerCase());
  const clients = new Set(input.clients.filter((c) => named(c.name)).map((c) => c.id));
  const projects = new Set(input.projects.filter((p) => named(p.name) || clients.has(p.client_id)).map((p) => p.id));
  const live = input.posts.filter((p) => !p.archived_at);
  const matched = live.filter((p) => projects.has(p.project_id) || named(p.name));
  const pool = matched.length ? matched : live;
  const activity = lastActivity(input);
  const size = new Map<string, number>();
  for (const c of input.comments) size.set(c.creative_id, (size.get(c.creative_id) ?? 0) + Math.min(c.body?.length ?? 0, COMMENT_CHARS) + 60);
  const picked: string[] = [];
  let used = 0;
  for (const p of [...pool].sort((a, b) => (activity.get(b.id) ?? "").localeCompare(activity.get(a.id) ?? ""))) {
    const cost = COPY_GUESS + (size.get(p.id) ?? 0) + 120;
    if (used + cost > budget && picked.length) break;
    picked.push(p.id);
    used += cost;
  }
  return picked;
}

const pct = (n: number | null) => (n === null ? "-" : `${Math.round(n * 100)}%`);
const num = (n: number | null, digits = 1) => (n === null ? "-" : String(Math.round(n * 10 ** digits) / 10 ** digits));

function analyticsSection(input: FactsInput, name: (id: string | null | undefined) => string | null, now: Date): string | null {
  if (!input.events) return null;
  const clientOf = new Map(input.projects.map((p) => [p.id, p.client_id]));
  const sample = new Set(input.clients.filter((c) => c.is_sample).map((c) => c.id));
  const clientName = new Map(input.clients.map((c) => [c.id, c.name]));
  const team = new Set((input.people ?? []).filter((p) => p.side === "team").map((p) => p.id));
  const posts: APost[] = input.posts
    .filter((p) => !p.archived_at && p.stage !== STAGE.cancelled && clientOf.has(p.project_id) && !sample.has(clientOf.get(p.project_id)!))
    .map((p) => ({
      id: p.id,
      name: p.name,
      projectId: p.project_id,
      clientId: clientOf.get(p.project_id)!,
      formats: p.formats?.length ? p.formats : p.format ? [p.format] : [],
      personId: p.lead_user_id ?? p.created_by ?? null,
      stage: p.stage,
      createdAt: p.created_at,
      approvedAt: p.approved_at,
      scheduledAt: p.scheduled_at,
    }));
  const ids = new Set(posts.map((p) => p.id));
  const versions: AVersion[] = [
    ...input.versions.filter((v) => ids.has(v.creative_id)).map((v) => ({ creativeId: v.creative_id, kind: "creative" as const, createdAt: v.created_at })),
    ...(input.copyVersions ?? []).filter((v) => ids.has(v.creative_id)).map((v) => ({ creativeId: v.creative_id, kind: "copy" as const, createdAt: v.created_at })),
  ];
  const comments: AComment[] = input.comments
    .filter((c) => ids.has(c.creative_id) && c.created_at)
    .map((c) => ({
      creativeId: c.creative_id,
      clientSide: !!c.for_client || !c.author_id || !team.has(c.author_id),
      category: c.issue_category ?? null,
      sentiment: c.sentiment ?? null,
      createdAt: c.created_at!,
      resolvedAt: c.resolved_at,
      closed: !!c.closed,
      isReply: !!c.parent_id,
    }));
  const events = input.events.filter((e) => ids.has(e.creativeId));
  const lead = (id: string) => input.leadDays?.[id] ?? 28;
  const a = computeAnalytics(posts, events, versions, comments, now, lead);
  const groupRows = (rows: GroupRow[], label: (id: string) => string | null) =>
    rows.map((r) =>
      row([
        label(r.id),
        r.posts,
        r.approved,
        num(r.medianDaysToApproval),
        num(r.medianDaysInClientReview),
        num(r.avgCreativeRounds),
        pct(r.firstTimeRight),
        pct(r.changesRequestedShare),
        r.clientComments,
        pct(r.negativeShare),
        num(r.medianDaysAhead),
        pct(r.metShare),
        r.lateSends,
        r.rework,
        num(r.medianTurnaroundHours),
      ]),
    );
  const header = "name|posts|approved|median days to approval|median days in Client Review|average artwork rounds|first time right|changes asked|client comments|negative comments|median days sent ahead|promise met|late sends|rework versions|median hours to answer the client";
  return `ANALYTICS, as Frank's Analytics page works it out (every post not archived, the sample client left out)
Whole workspace: ${a.posts} posts, ${a.approved} approved. Median days to approval ${num(a.speed.medianDaysToApproval)}; median days in Concept ${num(a.speed.medianDaysInStage.concept)}, Internal Review ${num(a.speed.medianDaysInStage.internal)}, Client Review ${num(a.speed.medianDaysInStage.client)}. Approved on time ${pct(a.speed.approvedOnTime)}. Average artwork rounds ${num(a.quality.avgCreativeRounds)}, copy rounds ${num(a.quality.avgCopyRounds)}; first time right ${pct(a.quality.firstTimeRight)}; changes asked on ${a.quality.changesRequestedPosts} posts (${pct(a.quality.changesRequestedShare)}). Rework: ${a.accountability.rework.artwork} artwork and ${a.accountability.rework.copy} copy versions after the first. Median hours to answer the client ${num(a.accountability.medianTurnaroundHours)}; last-minute approvals ${a.accountability.lastMinuteApprovals}; approved after going live ${a.accountability.approvedAfterLive}; missed going live ${a.accountability.missedLive}; scope changes ${a.accountability.scopeChanges}. Sent to the client a median ${num(a.promise.medianDaysAhead)} days ahead, the promise met ${pct(a.promise.metShare)}. Comments ${a.feedback.comments} (${a.feedback.clientSide} the client's, ${a.feedback.agencySide} the team's); still open ${a.feedback.unresolved}, the oldest ${num(a.feedback.oldestUnresolvedDays)} days; closed without being done ${a.feedback.closed}, ${a.feedback.closedFromClient} of them the client's; median days to be marked done ${num(a.feedback.medianDaysToResolve)}. Sentiment: ${a.feedback.sentiment.positive} positive, ${a.feedback.sentiment.neutral} neutral, ${a.feedback.sentiment.negative} negative, ${a.feedback.sentiment.unscored} unscored. Feedback by kind: ${a.feedback.byCategory.map((c) => `${c.category} ${c.count}`).join(", ") || "none"}.
Waiting on the team now: ${a.court.onUs.length} posts; waiting on the client: ${a.court.onClient.length}.

By client (${header})
${groupRows(groupAnalytics(posts, (p) => p.clientId, events, versions, comments, now, lead), (id) => clientName.get(id) ?? null).join("\n") || "none"}

By person, its lead or else whoever made it (${header})
${groupRows(groupAnalytics(posts, (p) => p.personId, events, versions, comments, now, lead), (id) => name(id)).join("\n") || "none"}`;
}

export function buildWorkspaceFacts(input: FactsInput, now: Date, timeZone: string, detail: string[] = []): string {
  const at = now.getTime();
  const clientName = new Map(input.clients.map((c) => [c.id, c.name]));
  const project = new Map(input.projects.map((p) => [p.id, p]));
  const folder = new Map(input.folders.map((f) => [f.id, f.name]));
  const status = new Map(input.statuses.map((s) => [s.id, s.label]));
  const person = new Map((input.people ?? []).map((p) => [p.id, p]));
  const name = (id: string | null | undefined) => (id ? (person.get(id)?.name ?? null) : null);

  const versions = new Map<string, { n: number; latest: string }>();
  for (const v of input.versions) {
    const s = versions.get(v.creative_id) ?? { n: 0, latest: v.created_at };
    s.n++;
    if (v.created_at > s.latest) s.latest = v.created_at;
    versions.set(v.creative_id, s);
  }
  const copies = new Map<string, number>();
  for (const v of input.copyVersions ?? []) copies.set(v.creative_id, (copies.get(v.creative_id) ?? 0) + 1);
  const comments = new Map<string, { open: number; resolved: number; closed: number }>();
  for (const c of input.comments) {
    const s = comments.get(c.creative_id) ?? { open: 0, resolved: 0, closed: 0 };
    if (c.resolved_at && c.closed) s.closed++;
    else if (c.resolved_at) s.resolved++;
    else s.open++;
    comments.set(c.creative_id, s);
  }

  const time = (iso: string | null | undefined) => (iso ? localTime(iso, timeZone) : null);
  const weekday = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long" }).format(now);

  const clients = input.clients.map((c) =>
    row([c.id, c.name, c.industry, time(c.created_at), c.archived_at ? "archived" : c.is_sample ? "sample" : "active"]),
  );
  const projects = input.projects.map((p) =>
    row([
      p.id,
      clientName.get(p.client_id),
      p.name,
      p.delivery === "continuous" ? "Project" : "Content Planner",
      p.type,
      p.due_on,
      p.folder_id ? folder.get(p.folder_id) : null,
      time(p.created_at),
      p.archived_at ? "archived" : "active",
    ]),
  );
  const posts = input.posts.map((c) => {
    const p = project.get(c.project_id);
    const v = versions.get(c.id);
    const cm = comments.get(c.id);
    const formats = (c.formats?.length ? c.formats : c.format ? [c.format] : []).map((f) => formatById(f)?.label ?? f).join(", ");
    const late = !c.archived_at && (isOverdue(c, at) || isPastDue(c, at));
    const team = (c.team_user_ids ?? []).map(name).filter(Boolean).join(", ");
    return row([
      c.id,
      p ? clientName.get(p.client_id) : null,
      p?.name,
      c.name,
      formats,
      c.stage === 0 ? "Idea" : stageLabel(c.stage, p?.delivery ?? "scheduled"),
      c.status_id ? status.get(c.status_id) : null,
      c.scheduled_at ? time(c.scheduled_at) : c.publish_on,
      c.due_on,
      time(c.created_at),
      name(c.created_by),
      name(c.lead_user_id),
      team,
      time(c.approved_at),
      v?.n ?? 0,
      v ? time(v.latest) : null,
      copies.get(c.id) ?? 0,
      cm?.open ?? 0,
      cm?.resolved ?? 0,
      cm?.closed ?? 0,
      c.archived_at ? "archived" : late ? "missed deadline" : isLive(c, at) ? "live" : null,
    ]);
  });

  // Word for word, for the posts picked: the latest copy, then every
  // comment in order, who wrote it and where it stands.
  const byPost = new Map<string, FactsComment[]>();
  for (const c of input.comments) {
    if (!byPost.has(c.creative_id)) byPost.set(c.creative_id, []);
    byPost.get(c.creative_id)!.push(c);
  }
  const postById = new Map(input.posts.map((p) => [p.id, p]));
  const details: string[] = [];
  let used = 0;
  for (const id of detail) {
    const post = postById.get(id);
    if (!post) continue;
    const copy = input.copy?.[id];
    const lines = [`# ${post.name} (${id})`];
    if (copy) {
      for (const [k, val] of Object.entries(copy.fields ?? {})) {
        if (typeof val === "string" && val.trim()) lines.push(`${k} (copy version ${copy.version_no}): ${clip(oneLine(val), COPY_CHARS)}`);
      }
      const slides = (copy.slide_text ?? []).filter((s) => s?.trim());
      if (slides.length) lines.push(`slide text: ${clip(slides.map((s, i) => `${i + 1}. ${oneLine(s)}`).join(" "), COPY_CHARS)}`);
    } else lines.push("no copy yet");
    const thread = [...(byPost.get(id) ?? [])].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
    for (const c of thread) {
      if (!c.body?.trim()) continue;
      const who = c.author_id
        ? `${name(c.author_id) ?? "someone"}${person.get(c.author_id)?.side === "client" ? " (client)" : " (team)"}${c.for_client ? ", logging what the client said" : ""}`
        : `${c.guest_name ?? "a guest"} (client, on a review link)`;
      const tags = [c.parent_id ? "reply" : null, c.visibility === "private" ? "private" : null, c.resolved_at ? (c.closed ? `closed without doing it${c.closed_reason ? `: ${oneLine(c.closed_reason)}` : ""}` : "done") : "open", c.issue_category, c.sentiment]
        .filter(Boolean)
        .join(", ");
      lines.push(`- ${time(c.created_at)} ${who} [${tags}]: ${clip(oneLine(c.body), COMMENT_CHARS)}`);
    }
    if (!thread.length) lines.push("no comments");
    const block = lines.join("\n");
    if (used + block.length > DETAIL_CHARS && details.length) break;
    details.push(block);
    used += block.length;
  }
  const analytics = analyticsSection(input, name, now);

  return `Now: ${localTime(now.toISOString(), timeZone)}, ${weekday} (${timeZone}). Every time below is in this time zone.

CLIENTS (id|name|industry|added|state)
${clients.join("\n") || "none"}

PROJECTS (id|client|name|kind|type|due date|folder|added|state)
${projects.join("\n") || "none"}

POSTS, newest added first (id|client|project|name|formats|stage|status|planned date|due date|added|added by|lead|team|approved|artwork versions|latest artwork version|copy versions|open comments|done comments|closed comments (the team decided not to do them)|flag)
${posts.join("\n") || "none"}${
    input.postsLeftOut > 0
      ? `\n\nOnly the newest ${input.posts.length} posts are listed: ${input.postsLeftOut} older ones are left out. Say so when it matters to the answer.`
      : ""
  }

CAPTIONS AND COMMENTS, word for word, for ${details.length} of the posts: the ones the question names, else the most recently active. Other posts' text isn't here; say so if it's needed.
${details.join("\n\n") || "none"}${analytics ? `\n\n${analytics}` : "\n\nANALYTICS: not given to this person (Analytics is for Owners and Admins)."}`;
}

// A data answer's links kept to the rows it was given (decided directly, 7
// Dec 2026): a link to a client, project or post whose id isn't among them
// is made plain words, never a link to something made up.
export function keepKnownLinks(text: string, input: Pick<FactsInput, "clients" | "projects" | "posts">): string {
  const known = new Set([...input.clients, ...input.projects, ...input.posts].map((r) => r.id));
  return text.replace(/\[([^\]]+)\]\(\/(clients|projects|creatives)\/([^)\s]+)\)/g, (all, words: string, _kind: string, id: string) =>
    known.has(id) ? all : words,
  );
}
