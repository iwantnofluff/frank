"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";

export type CalendarViewTableType = "scheduled" | "continuous";

export interface CalendarViewRow {
  id: string;
  name: string;
  column_order: string[];
  hidden_columns: string[];
  column_widths: Record<string, number>;
  // Its filters (phase189), each left out when it's everything.
  filters: ViewFilters;
  // The project it was made on (phase96); null for the shared ones saved
  // before.
  project_id: string | null;
  // The projects it's on (phase199): shared by its maker with others they're
  // part of, one view on all of them.
  project_ids: string[];
  // Seen by its maker only (phase200); public, the team's, otherwise.
  private: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// Agency-wide, not project-scoped — same reach as format_directions
// (supabase/migrations/phase10_calendar_views.sql). A view saved from one
// project's calendar is available from every other project's calendar too,
// which is the actual product ask ("saved globally... for other clients").
// Scoped by table_type (phase14_calendar_views_table_type.sql) since the
// Scheduled and Continuous tables have entirely different column sets — a
// view saved on one would otherwise show up as a nonsensical tab on the
// other.
// Since phase96 (decided directly) a view belongs to its project: this
// project's views, and the shared ones saved before, which stay shared
// until saved over from a project.
// Since phase199 a view is on whichever projects it's been put on
// (calendar_view_projects), its maker sharing it with others they're part
// of: this project's, and the shared ones from before phase96.
const VIEW_SELECT =
  "id, name, column_order, hidden_columns, column_widths, filters, project_id, private, created_by, created_at, updated_at, calendar_view_projects(project_id)";
type ViewRowWithLinks = Omit<CalendarViewRow, "project_ids"> & { calendar_view_projects: { project_id: string }[] | null };
const withProjectIds = (rows: ViewRowWithLinks[]): CalendarViewRow[] =>
  rows.map(({ calendar_view_projects, ...v }) => ({ ...v, project_ids: (calendar_view_projects ?? []).map((l) => l.project_id) }));

export function calendarViewsQuery(tableType: CalendarViewTableType, projectId: string) {
  return queryOptions({
    queryKey: ["calendar-views", tableType, projectId],
    queryFn: async (): Promise<CalendarViewRow[]> => {
      const supabase = createClient();
      // Side by side: the views this person sees are few, less than waiting
      // to learn which are this project's before asking for them.
      const [{ data: links, error: linkError }, { data, error }] = await Promise.all([
        supabase.from("calendar_view_projects").select("view_id, position").eq("project_id", projectId),
        supabase.from("calendar_views").select(VIEW_SELECT).eq("table_type", tableType).order("name"),
      ]);
      if (linkError) throw linkError;
      if (error) throw error;
      // The team's order for this project (phase231); by name until dragged,
      // and one added since after those placed.
      const place = new Map((links ?? []).map((l) => [l.view_id as string, l.position as number | null]));
      const at = (id: string) => place.get(id) ?? Number.MAX_SAFE_INTEGER;
      return withProjectIds(data as unknown as ViewRowWithLinks[])
        .filter((v) => v.project_id === null || place.has(v.id))
        .sort((a, b) => at(a.id) - at(b.id));
    },
  });
}

export function useCalendarViews(tableType: CalendarViewTableType, projectId: string) {
  return useQuery(calendarViewsQuery(tableType, projectId));
}

// Dragging a project's view tabs (phase231, decided directly 21 Dec 2026):
// one order for the whole team, set by anyone on it. Shown at once, and
// put back if it's refused.
export function useReorderViews(tableType: CalendarViewTableType, projectId: string) {
  const queryClient = useQueryClient();
  const key = ["calendar-views", tableType, projectId];
  return useMutation({
    mutationFn: async (viewIds: string[]) => {
      const { error } = await createClient().rpc("set_view_order", { p_project_id: projectId, p_view_ids: viewIds });
      if (error) throw error;
    },
    onMutate: async (viewIds) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<CalendarViewRow[]>(key);
      if (before) {
        const at = (id: string) => (viewIds.includes(id) ? viewIds.indexOf(id) : Number.MAX_SAFE_INTEGER);
        queryClient.setQueryData(key, [...before].sort((a, b) => at(a.id) - at(b.id)));
      }
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) queryClient.setQueryData(key, ctx.before);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

// My Profile → My Views and Views +'s "Add one of my views" (phase199): the
// views I made, each with the projects it's on.
export function useMyViews(enabled = true) {
  return useQuery({
    queryKey: ["my-views"],
    enabled,
    queryFn: async (): Promise<(CalendarViewRow & { table_type: CalendarViewTableType })[]> => {
      const supabase = createClient();
      const {
        data: { user },
      } = await signedInUser(supabase);
      if (!user) return [];
      const { data, error } = await supabase
        .from("calendar_views")
        .select(`${VIEW_SELECT}, table_type`)
        .eq("created_by", user.id)
        .not("project_id", "is", null)
        .order("name");
      if (error) throw error;
      return withProjectIds(data as unknown as ViewRowWithLinks[]) as (CalendarViewRow & { table_type: CalendarViewTableType })[];
    },
  });
}

// The projects I'm part of, for sharing a view with (phase199): RLS gives a
// team member exactly those, archived ones left out.
export function useMyProjectsForViews(enabled = true) {
  return useQuery({
    queryKey: ["my-projects-for-views"],
    enabled,
    queryFn: async (): Promise<{ id: string; name: string; delivery: CalendarViewTableType; client: string }[]> => {
      const { data, error } = await createClient()
        .from("projects")
        .select("id, name, delivery, clients(name)")
        .is("archived_at", null)
        .order("name");
      if (error) throw error;
      return (data ?? [])
        .map((p) => ({
          id: p.id as string,
          name: p.name as string,
          delivery: p.delivery as CalendarViewTableType,
          client: (p.clients as unknown as { name: string } | null)?.name ?? "",
        }))
        .sort((a, b) => a.client.localeCompare(b.client) || a.name.localeCompare(b.name));
    },
  });
}

async function invalidateViews(queryClient: ReturnType<typeof useQueryClient>) {
  await queryClient.invalidateQueries({ queryKey: ["calendar-views"], refetchType: "all" });
  await queryClient.invalidateQueries({ queryKey: ["my-views"], refetchType: "all" });
}

// One of my views put on more projects.
export function useAddViewToProjects() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ viewId, projectIds }: { viewId: string; projectIds: string[] }) => {
      if (!projectIds.length) return;
      const { data, error } = await createClient()
        .from("calendar_view_projects")
        .insert(projectIds.map((project_id) => ({ view_id: viewId, project_id })))
        .select("project_id");
      if (error) throw error;
      if ((data ?? []).length !== projectIds.length) throw new Error("Only your own views can be added, to projects you're part of.");
    },
    onSuccess: () => invalidateViews(queryClient),
  });
}

// Public or private (phase200), its maker's to say.
export function useSetViewPrivate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, private: isPrivate }: { id: string; private: boolean }) => {
      const { data, error } = await createClient().from("calendar_views").update({ private: isPrivate }).eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only the view's maker can make it public or private.");
    },
    onSuccess: () => invalidateViews(queryClient),
  });
}

// Taken off a project, staying on any others (and in My Views).
export function useRemoveViewFromProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ viewId, projectId }: { viewId: string; projectId: string }) => {
      const { data, error } = await createClient().from("calendar_view_projects").delete().eq("view_id", viewId).eq("project_id", projectId).select("view_id");
      if (error) throw error;
      if (!data?.length) throw new Error("You can't take this view off that project.");
    },
    onSuccess: () => invalidateViews(queryClient),
  });
}

export interface CalendarViewInput {
  name: string;
  // Made private as it's saved (phase200); public otherwise.
  private?: boolean;
  columnOrder: string[];
  hiddenColumns: string[];
  columnWidths: Record<string, number>;
  filters: ViewFilters;
}

// A view's filters (phase189): the statuses, languages, platforms, media
// and formats it shows, each left out when it's everything.
export interface ViewFilters {
  statuses?: string[];
  languages?: string[];
  // By id, "none" for posts without one (phase262).
  collections?: string[];
  platforms?: string[];
  // One, before several could be ticked (28 Dec 2026): read, not written.
  platform?: string;
  // Video or Static (3 Dec 2026).
  type?: string;
  // Of Post, Carousel, Reel and Story (28 Dec 2026).
  formats?: string[];
  // With or without artwork, and copy: "yes" or "no" (3 Dec 2026).
  creative?: string;
  copy?: string;
  // Its order (direct instruction, 15 Dec 2026, lib/table-sort.ts); left
  // out when it's the date, earliest first.
  sort?: { key: string; dir: string };
}

// calendar_views has no parent row to derive agency_id from via trigger
// (it's agency-internal reference data, same shape as clients/agencies
// themselves) — the caller's own agencyId is passed straight through,
// same pattern as use-create-client.ts.
export function useCreateCalendarView() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      agencyId,
      tableType,
      projectId,
      ...input
    }: CalendarViewInput & { agencyId: string; tableType: CalendarViewTableType; projectId: string }) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await signedInUser(supabase);
      if (!user) throw new Error("Not signed in");

      const { data, error } = await supabase
        .from("calendar_views")
        .insert({
          agency_id: agencyId,
          table_type: tableType,
          project_id: projectId,
          name: input.name,
          column_order: input.columnOrder,
          hidden_columns: input.hiddenColumns,
          column_widths: input.columnWidths,
          filters: input.filters,
          private: !!input.private,
          created_by: user.id,
        })
        .select()
        .single();
      if (error) throw error;
      return { ...(data as unknown as CalendarViewRow), project_ids: [projectId] };
    },
    onSuccess: () => invalidateViews(queryClient),
  });
}

export function useUpdateCalendarView() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, projectId, ...input }: CalendarViewInput & { id: string; projectId: string }) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("calendar_views")
        .update({
          name: input.name,
          column_order: input.columnOrder,
          hidden_columns: input.hiddenColumns,
          column_widths: input.columnWidths,
          filters: input.filters,
          // Saving over a shared view from before phase96 makes it this
          // project's; one shared since phase199 stays on all its projects.
          ...(projectId ? { project_id: projectId } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select(VIEW_SELECT)
        .single();
      if (error) throw error;
      return withProjectIds([data as unknown as ViewRowWithLinks])[0];
    },
    onSuccess: () => invalidateViews(queryClient),
  });
}

// Its name alone (phase201: its maker or an Owner), so an Owner renaming
// someone's view doesn't also save its columns over it (phase202).
export function useRenameCalendarView() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { data, error } = await createClient()
        .from("calendar_views")
        .update({ name, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only the view's maker or an Owner can rename it.");
    },
    onSuccess: () => invalidateViews(queryClient),
  });
}

export function useDeleteCalendarView() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const { data, error } = await supabase.from("calendar_views").delete().eq("id", id).select("id");
      if (error) throw error;
      // Its maker's or an Owner's to delete (phase201): blocked is said.
      if (!data?.length) throw new Error("Only the view's maker or an Owner can delete it.");
    },
    onSuccess: () => invalidateViews(queryClient),
  });
}
