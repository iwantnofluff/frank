import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_POSTS, type FactsCopy, type FactsInput } from "./workspace-facts.ts";

// The rows Ask Frank answers from (workspace-facts.ts), read through the
// asker's own session: RLS keeps it to what they can see, and the agency's
// own (a person in two workspaces gets this one's). Every list read whole,
// a page at a time, but posts, which stop at MAX_POSTS, newest first.

const PAGE = 1000;

async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, max = Infinity) {
  const rows: T[] = [];
  for (let from = 0; rows.length < max; from += PAGE) {
    const { data, error } = await page(from, Math.min(from + PAGE, max) - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

// The posts' ids a few hundred at a time, each lot read whole.
async function forPosts<T>(ids: string[], read: (ids: string[], from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 300) chunks.push(ids.slice(i, i + 300));
  return (await Promise.all(chunks.map((c) => all<T>((a, b) => read(c, a, b))))).flat();
}

// Analytics' own figures need the stage log, which only Owners and Admins
// read (phase71): asked for only for them.
export async function loadWorkspaceFacts(supabase: SupabaseClient, agencyId: string, opts: { analytics: boolean }): Promise<FactsInput> {
  const [allClients, allProjects, folders, statuses, allPosts, total, members, prefs] = await Promise.all([
    all<FactsInput["clients"][number]>((a, b) =>
      supabase.from("clients").select("id, name, industry, created_at, archived_at, is_sample").eq("agency_id", agencyId).order("name").range(a, b),
    ),
    all<FactsInput["projects"][number]>((a, b) =>
      supabase
        .from("projects")
        .select("id, client_id, name, delivery, type, due_on, folder_id, created_at, archived_at")
        .eq("agency_id", agencyId)
        .order("created_at")
        .range(a, b),
    ),
    all<FactsInput["folders"][number]>((a, b) => supabase.from("project_folders").select("id, name").eq("agency_id", agencyId).range(a, b)),
    all<FactsInput["statuses"][number]>((a, b) => supabase.from("stage_statuses").select("id, label").range(a, b)),
    all<FactsInput["posts"][number]>(
      (a, b) =>
        supabase
          .from("creatives")
          .select(
            "id, project_id, name, format, formats, stage, status_id, scheduled_at, due_on, publish_on, created_at, approved_at, archived_at, lead_user_id, team_user_ids, created_by",
          )
          .eq("agency_id", agencyId)
          .order("created_at", { ascending: false })
          .range(a, b),
      MAX_POSTS,
    ),
    supabase.from("creatives").select("id", { count: "exact", head: true }).eq("agency_id", agencyId),
    // The embed's type is a list; it's one user.
    all<{ user_id: string; client_id: string | null; user: unknown }>((a, b) =>
      supabase.from("memberships").select("user_id, client_id, user:users!memberships_user_id_fkey(name)").eq("agency_id", agencyId).range(a, b),
    ),
    all<{ client_id: string; lead_days: number | null }>((a, b) => supabase.from("client_preferences").select("client_id, lead_days").range(a, b)),
  ]);
  // The sample client (phase145) isn't the workspace's work: left out,
  // with its projects and posts, as Analytics leaves it out.
  const clients = allClients.filter((c) => !c.is_sample);
  const real = new Set(clients.map((c) => c.id));
  const projects = allProjects.filter((p) => real.has(p.client_id));
  const realProjects = new Set(projects.map((p) => p.id));
  const posts = allPosts.filter((p) => realProjects.has(p.project_id));
  const ids = posts.map((p) => p.id);
  const [versions, copyVersions, comments, events] = await Promise.all([
    forPosts<FactsInput["versions"][number]>(ids, (c, a, b) => supabase.from("creative_versions").select("creative_id, created_at").in("creative_id", c).range(a, b)),
    forPosts<{ creative_id: string; created_at: string }>(ids, (c, a, b) =>
      supabase.from("copy_versions").select("creative_id, created_at").in("creative_id", c).range(a, b),
    ),
    forPosts<FactsInput["comments"][number]>(ids, (c, a, b) =>
      supabase
        .from("comments")
        .select("creative_id, parent_id, author_id, guest_name, body, created_at, resolved_at, closed, closed_reason, visibility, for_client, issue_category, sentiment")
        .in("creative_id", c)
        .is("deleted_at", null)
        .order("created_at")
        .range(a, b),
    ),
    opts.analytics
      ? forPosts<{ creative_id: string; from_stage: number | null; to_stage: number; exception: string | null; at: string }>(ids, (c, a, b) =>
          supabase.from("creative_stage_events").select("creative_id, from_stage, to_stage, exception, at").in("creative_id", c).order("at").range(a, b),
        )
      : Promise.resolve(null),
  ]);
  // Each person once: their place on the team, else at a client.
  const people = new Map<string, { id: string; name: string; side: "team" | "client" }>();
  for (const m of members) {
    const name = (m.user as { name: string } | null)?.name;
    if (!name) continue;
    if (!m.client_id || !people.has(m.user_id)) people.set(m.user_id, { id: m.user_id, name, side: m.client_id ? "client" : "team" });
  }
  return {
    clients,
    projects,
    folders,
    statuses,
    posts,
    versions,
    copyVersions,
    comments,
    people: [...people.values()],
    events: events?.map((e) => ({ creativeId: e.creative_id, fromStage: e.from_stage, toStage: e.to_stage, exception: e.exception, at: e.at })) ?? null,
    leadDays: Object.fromEntries(prefs.filter((p) => p.lead_days !== null).map((p) => [p.client_id, p.lead_days as number])),
    postsLeftOut: Math.max(0, (total.count ?? allPosts.length) - allPosts.length),
  };
}

// The latest copy of the posts picked for detail (pickDetailPosts).
export async function loadLatestCopy(supabase: SupabaseClient, ids: string[]): Promise<Record<string, FactsCopy>> {
  const rows = await forPosts<FactsCopy & { creative_id: string }>(ids, (c, a, b) =>
    supabase.from("copy_versions").select("creative_id, version_no, fields, slide_text").in("creative_id", c).order("version_no", { ascending: false }).range(a, b),
  );
  const latest: Record<string, FactsCopy> = {};
  for (const r of rows) if (!latest[r.creative_id]) latest[r.creative_id] = { version_no: r.version_no, fields: r.fields, slide_text: r.slide_text };
  return latest;
}
