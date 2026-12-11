"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";

// Projects starred (phase213, decided directly 11 Dec 2026), shown on the
// left rail: the person's own, in this workspace, in the order starred.
// One no longer visible to them drops out (RLS).
export interface StarredProject {
  id: string;
  name: string;
  delivery: "scheduled" | "continuous";
  clientName: string | null;
}

export function useStarredProjects() {
  return useQuery({
    queryKey: ["starred-projects"],
    queryFn: async (): Promise<StarredProject[]> => {
      const supabase = createClient();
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
    },
  });
}

// Star a project, or unstar it.
export function useToggleStar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, starred }: { projectId: string; starred: boolean }) => {
      const supabase = createClient();
      if (starred) {
        const { error, count } = await supabase.from("starred_projects").delete({ count: "exact" }).eq("project_id", projectId);
        if (error) throw error;
        if (!count) throw new Error("Couldn't unstar it");
        return;
      }
      const {
        data: { user },
      } = await signedInUser(supabase);
      if (!user) throw new Error("Sign in to star a project");
      // agency_id comes from the project (trigger), not from here.
      const { error } = await supabase.from("starred_projects").insert({ user_id: user.id, project_id: projectId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["starred-projects"], refetchType: "all" });
    },
  });
}
