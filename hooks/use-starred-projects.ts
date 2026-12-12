"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";
import { fetchStarredProjects, STARRED_PROJECTS_KEY } from "@/lib/starred-projects";

// Projects starred, for the rail (lib/starred-projects.ts): on a fresh
// load already there from the server (the app's layout).
export type { StarredProject } from "@/lib/starred-projects";

export function useStarredProjects() {
  return useQuery({
    queryKey: STARRED_PROJECTS_KEY,
    queryFn: () => fetchStarredProjects(createClient()),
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
      await qc.invalidateQueries({ queryKey: STARRED_PROJECTS_KEY, refetchType: "all" });
    },
  });
}
