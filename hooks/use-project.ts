"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchProject } from "@/lib/page-data";

export interface ProjectRow {
  id: string;
  client_id: string;
  name: string;
  delivery: "scheduled" | "continuous";
  type: string | null;
  due_on: string | null;
  archived_at: string | null;
  // The Main Table's hidden columns, chosen when it was made (phase96).
  default_hidden_columns: string[];
  default_column_order: string[] | null;
  column_labels: Record<string, string>;
  // Who's on a new post's Team to start with (phase101).
  default_team_user_ids: string[];
  clients: { name: string } | null;
}

export function projectQuery(projectId: string) {
  return queryOptions({
    queryKey: ["project", projectId],
    queryFn: () => fetchProject(createClient(), projectId),
    enabled: !!projectId,
    // A project the caller can't see comes back as no row (PGRST116): said
    // at once, not after three retries (a shared Table link, opened by
    // someone not on the project).
    retry: (count, error) => (error as { code?: string }).code !== "PGRST116" && count < 3,
  });
}

export function useProject(projectId: string) {
  return useQuery(projectQuery(projectId));
}
