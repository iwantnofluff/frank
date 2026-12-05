"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { ActivityRow } from "@/hooks/use-project-activity";

export interface MyActivityRow extends ActivityRow {
  project_id: string;
  project_name: string;
}

const PAGE = 40;

// Activity (decided directly, 5 Dec 2026): everything happening across the
// projects I'm part of, newest first, a page at a time, or one project's
// (phase194, my_activity_feed: each project's Activity log, read across
// them all). The team's only; a client's people get none.
export function useMyActivity(projectId: string | null, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["my-activity", projectId],
    enabled,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<MyActivityRow[]> => {
      const { data, error } = await createClient().rpc("my_activity_feed", {
        p_project_id: projectId,
        p_before: pageParam,
        p_limit: PAGE,
      });
      if (error) throw error;
      return (data ?? []) as MyActivityRow[];
    },
    // Earlier than the last one shown; none once a page comes back short.
    getNextPageParam: (last) => (last.length < PAGE ? null : last[last.length - 1].at),
  });
}

// The projects I'm part of, for Activity's pills: not archived, by name.
// RLS gives the team member exactly the projects they're on.
export function useMyActivityProjects(enabled: boolean) {
  return useQuery({
    queryKey: ["my-activity-projects"],
    enabled,
    queryFn: async (): Promise<{ id: string; name: string }[]> => {
      const { data, error } = await createClient().from("projects").select("id, name").is("archived_at", null).order("name");
      if (error) throw error;
      return (data ?? []) as { id: string; name: string }[];
    },
  });
}
