import { STAGE } from "./stage-labels.ts";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AComment, AEvent, APost, AVersion } from "./analytics.ts";
import { projectHealth, type ProjectHealth } from "./project-health.ts";

// What a month's health is scored from: the posts planned in that month,
// with their stage moves, versions and comments. It used to be the whole
// workspace's history, as Analytics reads it, so the score came in well
// after the table (reported directly, 25 Dec 2026). RLS scopes every read.
export interface MonthHealth {
  posts: APost[];
  events: AEvent[];
  versions: AVersion[];
  comments: AComment[];
  // Each client's "sent ahead" promise in days (phase72; 28 unless set).
  leadDays: Record<string, number>;
}

interface Row {
  id: string;
  name: string;
  project_id: string;
  format: string | null;
  formats: string[] | null;
  lead_user_id: string | null;
  created_by: string | null;
  stage: number;
  created_at: string;
  approved_at: string | null;
  scheduled_at: string | null;
  due_on: string | null;
  project: { client_id: string };
  events: { from_stage: number | null; to_stage: number; exception: string | null; at: string }[];
  artwork: { created_at: string }[];
  copy: { created_at: string }[];
  comments: {
    author_id: string | null;
    parent_id: string | null;
    issue_category: string | null;
    sentiment: AComment["sentiment"];
    created_at: string;
    resolved_at: string | null;
    deleted_at: string | null;
    for_client: boolean | null;
  }[];
}

const SELECT = `id, name, project_id, format, formats, lead_user_id, created_by, stage, created_at, approved_at, scheduled_at, due_on,
  project:projects!inner(client_id, client:clients!inner(is_sample)),
  events:creative_stage_events(from_stage, to_stage, exception, at),
  artwork:creative_versions(created_at),
  copy:copy_versions(created_at),
  comments(author_id, parent_id, issue_category, sentiment, created_at, resolved_at, deleted_at, for_client)`;

// Supabase answers this many at a time.
const PAGE = 1000;
const two = (n: number) => String(n).padStart(2, "0");

export const monthKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}`;
const monthSpan = (d: Date) => ({ start: new Date(d.getFullYear(), d.getMonth(), 1), end: new Date(d.getFullYear(), d.getMonth() + 1, 1) });

// One project's score from it.
export function healthIn(data: MonthHealth, projectId: string, month: Date, now: Date, within?: { start: Date; end: Date }): ProjectHealth {
  const { start, end } = within ?? monthSpan(month);
  return projectHealth(projectId, data.posts, data.events, data.versions, data.comments, start, end, now, (c) => data.leadDays[c] ?? 28);
}

// `within`: when the month starts and ends, where that isn't this machine's
// own time (the server's, lib/health-seed.ts).
export async function fetchMonthHealth(s: SupabaseClient, month: Date, within?: { start: Date; end: Date }): Promise<MonthHealth> {
  const { start, end } = within ?? monthSpan(month);
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  // By its planned date, else (a Project's) its due date, as dueAt reads it.
  const planned = `and(scheduled_at.gte.${start.toISOString()},scheduled_at.lt.${end.toISOString()})`;
  const due = `and(scheduled_at.is.null,due_on.gte.${monthKey(month)}-01,due_on.lte.${monthKey(month)}-${two(lastDay)})`;

  const readPosts = async () => {
    const rows: Row[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await s
        .from("creatives")
        .select(SELECT)
        // The sample client (phase145) isn't the agency's work: left out.
        .eq("project.client.is_sample", false)
        .is("archived_at", null)
        // Called off: neither on time nor late.
        .neq("stage", STAGE.cancelled)
        .or(`${planned},${due}`)
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...(data as unknown as Row[]));
      if (data.length < PAGE) return rows;
    }
  };
  const [rows, members, prefs] = await Promise.all([
    readPosts(),
    // Who's on the client's side, for whose comment it is.
    s.from("memberships").select("user_id").not("client_id", "is", null),
    s.from("client_preferences").select("client_id, lead_days"),
  ]);
  if (members.error) throw members.error;
  if (prefs.error) throw prefs.error;
  const clientPeople = new Set(members.data.map((m) => m.user_id as string));

  return {
    leadDays: Object.fromEntries(prefs.data.map((p) => [p.client_id as string, p.lead_days as number])),
    posts: rows.map((c) => ({
      id: c.id,
      name: c.name,
      projectId: c.project_id,
      clientId: c.project.client_id,
      formats: c.formats?.length ? c.formats : [c.format ?? ""],
      personId: c.lead_user_id ?? c.created_by,
      stage: c.stage,
      createdAt: c.created_at,
      approvedAt: c.approved_at,
      scheduledAt: c.scheduled_at,
      dueOn: c.due_on,
    })),
    events: rows.flatMap((c) => c.events.map((e) => ({ creativeId: c.id, fromStage: e.from_stage, toStage: e.to_stage, exception: e.exception, at: e.at }))),
    versions: rows.flatMap((c) => [
      ...c.artwork.map((v) => ({ creativeId: c.id, kind: "creative" as const, createdAt: v.created_at })),
      ...c.copy.map((v) => ({ creativeId: c.id, kind: "copy" as const, createdAt: v.created_at })),
    ]),
    comments: rows.flatMap((c) =>
      c.comments
        .filter((m) => !m.deleted_at)
        .map((m) => ({
          creativeId: c.id,
          clientSide: !!m.for_client || !m.author_id || clientPeople.has(m.author_id),
          category: m.issue_category,
          sentiment: m.sentiment,
          createdAt: m.created_at,
          resolvedAt: m.resolved_at,
          isReply: !!m.parent_id,
        })),
    ),
  };
}
