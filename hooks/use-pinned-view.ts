"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";

// The view I've pinned on a project's table (phase216, decided directly 12
// Dec 2026): mine alone, one per project; first in its tabs, and where the
// project opens. Null when none is.
export function pinnedViewQuery(projectId: string, enabled = true) {
  return queryOptions({
    queryKey: ["pinned-view", projectId],
    enabled: enabled && !!projectId,
    queryFn: async (): Promise<string | null> => {
      const supabase = createClient();
      const { data, error } = await supabase.from("pinned_views").select("view_id").eq("project_id", projectId).maybeSingle();
      if (error) throw error;
      return (data?.view_id as string | undefined) ?? null;
    },
  });
}

export function usePinnedView(projectId: string, enabled = true) {
  return useQuery(pinnedViewQuery(projectId, enabled));
}

// Pin a view on a project, in place of any pinned there; or unpin (null).
export function useSetPinnedView(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (viewId: string | null) => {
      const supabase = createClient();
      if (viewId === null) {
        const { error, count } = await supabase.from("pinned_views").delete({ count: "exact" }).eq("project_id", projectId);
        if (error) throw error;
        if (!count) throw new Error("Couldn't unpin it");
        return;
      }
      const {
        data: { user },
      } = await signedInUser(supabase);
      if (!user) throw new Error("Sign in to pin a view");
      // agency_id comes from the project (trigger), not from here.
      const { data, error } = await supabase
        .from("pinned_views")
        .upsert({ user_id: user.id, project_id: projectId, view_id: viewId }, { onConflict: "user_id,project_id" })
        .select("view_id");
      if (error) throw error;
      if (!data?.length) throw new Error("Couldn't pin it");
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["pinned-view", projectId], refetchType: "all" });
    },
  });
}
