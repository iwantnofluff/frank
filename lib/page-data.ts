import type { SupabaseClient } from "@supabase/supabase-js";
import type { MyAgency } from "@/hooks/use-my-agency";
import type { MyMembership } from "@/hooks/use-my-membership";
import type { MyProfile } from "@/hooks/use-my-profile";
import type { AgencySettingsRow } from "@/hooks/use-agency-settings";
import type { ClientRow } from "@/hooks/use-clients";
import type { ClientDetailRow } from "@/hooks/use-client";
import type { ProjectListRow } from "@/hooks/use-projects";
import type { ProjectFolderRow } from "@/hooks/use-project-folders";
import type { AgencyCreativeStats } from "@/hooks/use-agency-creative-stats";
import type { ClientListStats } from "@/hooks/use-client-list-stats";
import type { ClientUser } from "@/hooks/use-client-users";
import type { ProjectRow } from "@/hooks/use-project";
import type { CreativeListRow } from "@/hooks/use-creatives";
import type { CustomColumnRow } from "@/hooks/use-custom-columns";
import { bandOf, type Exception } from "@/lib/stage-labels";
import { isTeamRole } from "@/lib/team-roles";
import type { PutOff, Teammate } from "@/lib/todo";
import type { StatusLike } from "@/lib/project-statuses";
import type { ClientFeedback, HomePost, HomeProject, PostContent } from "@/lib/home";

// What the main pages open with, read the same way by the browser (each
// hook's queryFn) and by the server, which sends it with a page loaded
// afresh (lib/page-seed.ts). Always through the person's own session, so
// it's only ever what they can see. Nothing here may depend on the time or
// the time zone: the server's aren't the reader's.

export const PROFILE_COLUMNS =
  "id, email, name, first_name, last_name, designation, bio, avatar_asset_id, releases_seen, tips_every_hours, tips_seen, tips_last_at, tour_seen_at, team_role, display_size, appearance";

export async function fetchMyAgency(supabase: SupabaseClient, userId: string): Promise<MyAgency | null> {
  const { data, error } = await supabase
    .from("memberships")
    .select("agency_id, client_id, role, can_invite, agencies(name, client_limit, seat_limit, plan, subdomain, trial_ends_at, storage_limit_bytes)")
    .eq("user_id", userId)
    .is("removed_at", null)
    .not("accepted_at", "is", null)
    .order("client_id", { ascending: true, nullsFirst: true });

  if (error) throw error;
  if (!data || data.length === 0) return null;

  const row = data[0] as unknown as {
    agency_id: string;
    client_id: string | null;
    role: MyMembership["role"];
    can_invite: boolean;
    agencies: {
      name: string;
      client_limit: number | null;
      seat_limit: number | null;
      plan: string;
      subdomain: string | null;
      trial_ends_at: string | null;
      storage_limit_bytes: number | null;
    } | null;
  };
  return {
    agencyId: row.agency_id,
    name: row.agencies?.name ?? "Workspace",
    // The agency's plan limit (phase37), enforced by the database.
    // null is unlimited (phase38).
    clientLimit: row.agencies?.client_limit ?? null,
    seatLimit: row.agencies?.seat_limit ?? null,
    plan: row.agencies?.plan ?? "free",
    // Its address, agencyname.beingfrank.app (phase36).
    subdomain: row.agencies?.subdomain ?? null,
    // Free's 30-day trial, and the plan's storage (phase41). null
    // storage is unlimited.
    trialEndsAt: row.agencies?.trial_ends_at ?? null,
    storageLimit: row.agencies?.storage_limit_bytes ?? null,
    membership: { role: row.role, client_id: row.client_id, can_invite: row.can_invite },
  };
}

export async function fetchMyProfile(supabase: SupabaseClient, userId: string): Promise<MyProfile> {
  const { data, error } = await supabase
    .from("users")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data;
}

export async function fetchAgencySettings(supabase: SupabaseClient, agencyId: string): Promise<AgencySettingsRow | null> {
  const { data, error } = await supabase
    .from("agency_settings")
    .select("agency_id, theme, logo_asset_id, custom_presets, notification_keep_days, review_approved_days, house_style, board_width")
    .eq("agency_id", agencyId)
    .maybeSingle();

  if (error) throw error;
  return data as AgencySettingsRow | null;
}

export async function fetchClients(supabase: SupabaseClient): Promise<ClientRow[]> {
  // RLS scopes this to the caller's agency (and, for a client-side
  // membership, to that one client) — no agency_id filter is added
  // here, the database enforces it regardless of what this query says.
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, industry, accent_colour, archived_at, logo_asset_id, description, is_sample, sample_expires_at, created_at")
    .order("name");

  if (error) throw error;
  return data;
}

export async function fetchClient(supabase: SupabaseClient, clientId: string): Promise<ClientDetailRow> {
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, industry, accent_colour, archived_at, logo_asset_id, description, is_sample, sample_expires_at, starred_languages")
    .eq("id", clientId)
    .single();

  if (error) throw error;
  return data;
}

export async function fetchProjects(supabase: SupabaseClient, clientId: string): Promise<ProjectListRow[]> {
  // Fetches archived projects too, filtered client-side by the page —
  // same shape as use-clients.ts, so the client workspace page can
  // offer its own Active/Archived toggle rather than archiving being
  // a one-way door with nothing to see or undo it.
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, type, delivery, accent_colour, due_on, archived_at, folder_id, description, icon, created_at")
    .eq("client_id", clientId)
    .order("position");

  if (error) throw error;
  return data;
}

export async function fetchProjectFolders(supabase: SupabaseClient, clientId: string): Promise<ProjectFolderRow[]> {
  const { data, error } = await supabase
    .from("project_folders")
    .select("id, client_id, name, position")
    .eq("client_id", clientId)
    .order("position");

  if (error) throw error;
  return data;
}

export async function fetchAgencyCreativeStats(supabase: SupabaseClient): Promise<AgencyCreativeStats> {
  const [projects, grouped] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.rpc("creative_stage_counts"),
  ]);
  if (projects.error) throw projects.error;

  type Group = { stage: number; exception: Exception | null; n: number };
  let groups: Group[];
  if (!grouped.error) {
    groups = (grouped.data ?? []) as Group[];
  } else {
    const { data: creatives, error: creativesError } = await supabase
      .from("creatives")
      .select("stage, exception")
      .is("archived_at", null);
    if (creativesError) throw creativesError;
    groups = creatives.map((c) => ({ stage: c.stage, exception: c.exception, n: 1 }));
  }

  let waitingOnApproval = 0;
  let feedbackToAction = 0;
  for (const g of groups) {
    const band = bandOf(g.stage, g.exception);
    if (band === "review") waitingOnApproval += Number(g.n);
    else if (band === "changes_requested" || band === "rejected") feedbackToAction += Number(g.n);
  }

  return { liveProjects: projects.count ?? 0, waitingOnApproval, feedbackToAction };
}

export async function fetchClientListStats(supabase: SupabaseClient): Promise<Record<string, ClientListStats>> {
  const { data: rows, error: rpcError } = await supabase.rpc("client_list_stats");
  if (!rpcError) {
    const stats: Record<string, ClientListStats> = {};
    for (const r of (rows ?? []) as { client_id: string; active_projects: number; last_activity: string | null }[]) {
      stats[r.client_id] = { activeProjectCount: Number(r.active_projects), lastActivityAt: r.last_activity };
    }
    return stats;
  }

  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select("id");
  if (clientsError) throw clientsError;

  const stats: Record<string, ClientListStats> = {};
  for (const c of clients) {
    stats[c.id] = { activeProjectCount: 0, lastActivityAt: null };
  }

  const { data: projects, error: projectsError } = await supabase
    .from("projects")
    .select("id, client_id")
    .is("archived_at", null);
  if (projectsError) throw projectsError;

  const clientIdByProjectId = new Map(projects.map((p) => [p.id, p.client_id]));
  for (const p of projects) {
    const s = stats[p.client_id];
    if (s) s.activeProjectCount++;
  }

  const projectIds = projects.map((p) => p.id);
  if (projectIds.length === 0) return stats;

  const { data: creatives, error: creativesError } = await supabase
    .from("creatives")
    .select("project_id, created_at")
    .in("project_id", projectIds)
    .is("archived_at", null);
  if (creativesError) throw creativesError;

  for (const c of creatives) {
    const clientId = clientIdByProjectId.get(c.project_id);
    const s = clientId ? stats[clientId] : undefined;
    if (s && (!s.lastActivityAt || c.created_at > s.lastActivityAt)) {
      s.lastActivityAt = c.created_at;
    }
  }

  return stats;
}

export async function fetchClientUsers(supabase: SupabaseClient): Promise<Record<string, ClientUser[]>> {
  const { data, error } = await supabase
    .from("memberships")
    .select("client_id, user_id, accepted_at, user:users!memberships_user_id_fkey(name, email)")
    .not("client_id", "is", null)
    .is("removed_at", null);
  if (error) throw error;
  type Row = { client_id: string; user_id: string; accepted_at: string | null; user: { name: string | null; email: string | null } | null };
  const byClient: Record<string, ClientUser[]> = {};
  for (const m of data as unknown as Row[]) {
    (byClient[m.client_id] ??= []).push({
      userId: m.user_id,
      name: m.user?.name || m.user?.email || "Someone",
      accepted: !!m.accepted_at,
    });
  }
  for (const list of Object.values(byClient)) list.sort((a, b) => a.name.localeCompare(b.name));
  return byClient;
}

export async function fetchProject(supabase: SupabaseClient, projectId: string): Promise<ProjectRow> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, client_id, name, delivery, type, due_on, archived_at, default_hidden_columns, default_column_order, column_labels, default_team_user_ids, clients(name)")
    .eq("id", projectId)
    .single();

  if (error) throw error;
  return data as unknown as ProjectRow;
}

export async function fetchCreatives(supabase: SupabaseClient, projectId: string): Promise<CreativeListRow[]> {
  // Plain select plus a second query for lead names, merged client-side
  // — same reasoning as hooks/use-comments.ts's author resolution:
  // lead_user_id is nullable, and this avoids depending on an embedded
  // join's row-dropping behaviour for that case.
  // Fetches archived creatives too, filtered client-side by the page —
  // same shape as use-projects.ts, so a project's own Active/Archived
  // toggle can offer them back rather than deleting being a one-way
  // door. FeedPreviewGrid/ShareModal (the two other callers) filter
  // archived ones back out themselves, same convention.
  const { data: rows, error } = await supabase
    .from("creatives")
    .select(
      "id, name, format, stage, exception, status_id, language, collection:collections(id, name), lead_user_id, team_user_ids, concept, reference_url, reference_urls, slide_count, sizes, slide_text, thumbnail_text, voiceover, approach_notes, scheduled_at, formats, destination, added_on, due_on, publish_on, published_at, artwork_removed_at, cx, caption_count, headline_count, archived_at",
    )
    .eq("project_id", projectId)
    .order("position");

  if (error) throw error;

  const leadIds = [
    ...new Set(rows.flatMap((r) => [r.lead_user_id, ...((r.team_user_ids as string[] | null) ?? [])]).filter((id): id is string => !!id)),
  ];
  let namesById = new Map<string, string>();
  if (leadIds.length > 0) {
    const { data: users, error: usersError } = await supabase
      .from("users")
      .select("id, name")
      .in("id", leadIds);
    if (usersError) throw usersError;
    namesById = new Map(users.map((u) => [u.id, u.name]));
  }

  return rows.map((r) => ({
    ...r,
    lead: r.lead_user_id ? { name: namesById.get(r.lead_user_id) ?? "" } : null,
    team: ((r.team_user_ids as string[] | null) ?? []).map((id) => ({ id, name: namesById.get(id) ?? "" })),
  })) as unknown as CreativeListRow[];
}

export async function fetchCustomColumns(supabase: SupabaseClient, projectId: string): Promise<CustomColumnRow[]> {
  const { data, error } = await supabase
    .from("custom_columns")
    .select("id, key, label, type, options, position, modal_section, created_by")
    .eq("project_id", projectId)
    .is("archived_at", null)
    .order("position");

  if (error) throw error;
  return data;
}

// Which statuses hide their posts (phase143).
export async function fetchHiddenStatuses(supabase: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await supabase.from("stage_statuses").select("id").eq("hides_post", true);
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.id as string));
}

// Home's posts (lib/home.ts): every one not finished, and those planned
// since about two months ago, for this month's and last month's on time.
// The sample client isn't the agency's work: left out.
const HOME_POST = `id, name, format, formats, sizes, stage, exception, team_user_ids, scheduled_at, due_on, publish_on, published_at, approved_at, artwork_removed_at, status_id,
  status:stage_statuses(label, hides_post),
  project:projects!inner(id, name, delivery, client:clients!inner(id, name, logo_asset_id))`;
const HOME_BACK_MS = 70 * 86_400_000;

export async function fetchHomePosts(supabase: SupabaseClient): Promise<HomePost[]> {
  // Longer ago than either month could start, whatever the time zone.
  const since = new Date(Date.now() - HOME_BACK_MS).toISOString();
  const day = since.slice(0, 10);
  const rows: HomePost[] = [];
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("creatives")
      .select(HOME_POST)
      .is("archived_at", null)
      .is("project.archived_at", null)
      .is("project.client.archived_at", null)
      .eq("project.client.is_sample", false)
      .or(`stage.lt.5,scheduled_at.gte.${since},due_on.gte.${day},publish_on.gte.${day}`)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data as unknown as HomePost[]).map((p) => ({ ...p, team_user_ids: p.team_user_ids ?? [], sizes: p.sizes ?? {} })));
    if (data.length < PAGE) return rows;
  }
}

// When each post now with its client was sent (review_sent_at, phase251).
export async function fetchReviewSentAt(supabase: SupabaseClient): Promise<Record<string, string | null>> {
  const { data, error } = await supabase.rpc("review_sent_at");
  if (error) throw error;
  return Object.fromEntries(((data ?? []) as { creative_id: string; sent_at: string | null }[]).map((r) => [r.creative_id, r.sent_at]));
}

// Every status list this person sees, each status with whose it is (null:
// the agency's own), in order, to letter a post's pill as the tables do.
export type ListedStatus = StatusLike & { client_id: string | null };
export async function fetchAllStatuses(supabase: SupabaseClient): Promise<ListedStatus[]> {
  const { data, error } = await supabase.from("stage_statuses").select("id, stage, label, client_id").order("stage").order("position").order("created_at");
  if (error) throw error;
  return data as ListedStatus[];
}

// What each unapproved post has so far, and the client's comments still
// open (phase252).
export async function fetchPostContent(supabase: SupabaseClient): Promise<Record<string, PostContent>> {
  const { data, error } = await supabase.rpc("dashboard_post_content");
  if (error) throw error;
  type Row = { creative_id: string; has_artwork: boolean; has_copy: boolean; copy_optional: boolean; has_concept: boolean; open_comments: number; copy_comments: number; artwork_comments: number };
  return Object.fromEntries(
    ((data ?? []) as Row[]).map((r) => [
      r.creative_id,
      {
        artwork: r.has_artwork, copy: r.has_copy, copyOptional: r.copy_optional, concept: r.has_concept,
        comments: { all: r.open_comments, copy: r.copy_comments, artwork: r.artwork_comments },
      },
    ]),
  );
}

export async function fetchClientFeedback(supabase: SupabaseClient): Promise<ClientFeedback[]> {
  const { data, error } = await supabase.rpc("open_client_feedback");
  if (error) throw error;
  type Row = { comment_id: string; creative_id: string; body: string; said_at: string; who: string | null; logged_by: string | null; client_source: string | null; replied: boolean };
  return ((data ?? []) as Row[]).map((r) => ({
    commentId: r.comment_id,
    postId: r.creative_id,
    body: r.body,
    at: r.said_at,
    who: r.who,
    loggedBy: r.logged_by,
    source: r.client_source,
    replied: r.replied,
  }));
}

// The team by id, with each one's role type (phase205) and whether they
// lead it (phase258), for whose a step
// on the Dashboard's To Do is.
export async function fetchTeammates(supabase: SupabaseClient): Promise<Record<string, Teammate>> {
  const { data, error } = await supabase
    .from("memberships")
    .select("user_id, is_lead, user:users!memberships_user_id_fkey(name, team_role)")
    .is("client_id", null)
    .is("removed_at", null);
  if (error) throw error;
  type Row = { user_id: string; is_lead: boolean; user: { name: string | null; team_role: string | null } | null };
  return Object.fromEntries((data as unknown as Row[]).map((r) => [r.user_id, { name: r.user?.name ?? "", role: isTeamRole(r.user?.team_role) ? r.user.team_role : null, lead: r.is_lead }]));
}

// What this person has put off on it and isn't back yet (phase253).
export async function fetchPutOff(supabase: SupabaseClient): Promise<PutOff[]> {
  const { data, error } = await supabase.from("todo_put_off").select("creative_id, kind, until").gt("until", new Date().toISOString());
  if (error) throw error;
  return data as PutOff[];
}

export async function fetchHomeProjects(supabase: SupabaseClient): Promise<HomeProject[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, delivery, client:clients!inner(id, name, logo_asset_id, accent_colour)")
    .is("archived_at", null)
    .is("client.archived_at", null)
    .eq("client.is_sample", false)
    .order("name");
  if (error) throw error;
  return data as unknown as HomeProject[];
}

// Clients starred (phase251), the person's own, in the order starred, for
// the rail and the Dashboard's Favourites. One archived, or no longer
// theirs to see, drops out.
export interface StarredClient {
  id: string;
  name: string;
}
export async function fetchStarredClients(supabase: SupabaseClient): Promise<StarredClient[]> {
  const { data: stars, error } = await supabase.from("starred_clients").select("client_id").order("created_at");
  if (error) throw error;
  const ids = (stars ?? []).map((r) => r.client_id as string);
  if (!ids.length) return [];
  const { data: clients, error: clientsError } = await supabase.from("clients").select("id, name").in("id", ids).is("archived_at", null);
  if (clientsError) throw clientsError;
  const byId = new Map((clients ?? []).map((c) => [c.id as string, c as StarredClient]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
