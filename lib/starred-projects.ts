import type { SupabaseClient } from "@supabase/supabase-js";

// Projects starred (phase213, decided directly 11 Dec 2026), shown on the
// left rail: the person's own, in this workspace, in the order starred.
// One no longer visible to them drops out (RLS). Read in the browser
// (useStarredProjects) and, on a fresh load, on the server with the page,
// so the rail is drawn with them from the start (direct instruction, 12
// Dec 2026: the starred project moved into place after the page loaded).
export interface StarredProject {
  id: string;
  name: string;
  delivery: "scheduled" | "continuous";
  clientName: string | null;
}

export const STARRED_PROJECTS_KEY = ["starred-projects"] as const;

export async function fetchStarredProjects(supabase: SupabaseClient): Promise<StarredProject[]> {
  const { data: stars, error } = await supabase.from("starred_projects").select("project_id").order("created_at");
  if (error) throw error;
  const ids = (stars ?? []).map((s) => s.project_id as string);
  if (!ids.length) return [];
  // Two plain queries: a starred project's own row, with its client.
  const { data: projects, error: projectsError } = await supabase
    .from("projects")
    .select("id, name, delivery, archived_at, clients(name)")
    .in("id", ids);
  if (projectsError) throw projectsError;
  const byId = new Map((projects ?? []).map((p) => [p.id as string, p]));
  return ids.flatMap((id) => {
    const p = byId.get(id);
    if (!p || p.archived_at) return [];
    return [
      {
        id,
        name: p.name as string,
        delivery: p.delivery as StarredProject["delivery"],
        clientName: (p.clients as unknown as { name: string } | null)?.name ?? null,
      },
    ];
  });
}
