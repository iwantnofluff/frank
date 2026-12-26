"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchProjectFolders } from "@/lib/page-data";

export interface ProjectFolderRow {
  id: string;
  client_id: string;
  name: string;
  position: number;
}

export function projectFoldersQuery(clientId: string) {
  return queryOptions({
    queryKey: ["project-folders", clientId],
    queryFn: () => fetchProjectFolders(createClient(), clientId),
    enabled: !!clientId,
  });
}

export function useProjectFolders(clientId: string) {
  return useQuery(projectFoldersQuery(clientId));
}
