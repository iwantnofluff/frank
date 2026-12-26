"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { teamRoleLabel } from "@/lib/team-roles";

// Each person's role on a project (phase85): "Designer", "Lead"… by user id,
// set for them there; and each person's role type (phase205, decided
// directly 8 Dec 2026), shown wherever none's set. RLS keeps the people to
// those the reader can see.
export interface ProjectRoles {
  // Set for them on this project.
  set: Record<string, string>;
  // Their role type, by its label.
  types: Record<string, string>;
}

export function projectRolePartsQuery(projectId: string) {
  return queryOptions({
    queryKey: ["project-roles", projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<ProjectRoles> => {
      const supabase = createClient();
      const [roles, people] = await Promise.all([
        supabase.from("project_roles").select("user_id, role").eq("project_id", projectId),
        supabase.from("users").select("id, team_role").not("team_role", "is", null),
      ]);
      if (roles.error) throw roles.error;
      if (people.error) throw people.error;
      return {
        set: Object.fromEntries(roles.data.map((r) => [r.user_id as string, r.role as string])),
        types: Object.fromEntries(
          people.data.flatMap((u) => {
            const label = teamRoleLabel(u.team_role as string);
            return label ? [[u.id as string, label]] : [];
          }),
        ),
      };
    },
  });
}

export function useProjectRoleParts(projectId: string) {
  return useQuery(projectRolePartsQuery(projectId));
}

// What shows after each name in the Team column: the role set on the
// project, else their role type.
export function useProjectRoles(projectId: string) {
  const parts = useProjectRoleParts(projectId);
  const data = parts.data ? { ...parts.data.types, ...parts.data.set } : undefined;
  return { ...parts, data };
}

// Sets someone's role; blank clears it. Checks the write landed: a blocked
// one reports nothing rather than failing on its own.
export function useSetProjectRole(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      const supabase = createClient();
      const value = role.trim();
      if (!value) {
        const { error } = await supabase.from("project_roles").delete().eq("project_id", projectId).eq("user_id", userId);
        if (error) throw error;
        return;
      }
      const { data, error } = await supabase
        .from("project_roles")
        .upsert({ project_id: projectId, user_id: userId, role: value, updated_at: new Date().toISOString() })
        .select("user_id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Only Owners and Admins can set roles.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["project-roles", projectId] }),
  });
}
