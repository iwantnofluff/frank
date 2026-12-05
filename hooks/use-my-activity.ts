"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { ActivityRow } from "@/hooks/use-project-activity";

export interface MyActivityRow extends ActivityRow {
  project_id: string;
  project_name: string;
  client_id: string;
  client_name: string;
}

const PAGE = 40;

// Activity (decided directly, 5 Dec 2026): everything happening across the
// projects I'm part of, newest first, a page at a time, or one client's
// (phase194/195, my_activity_feed: each project's Activity log, read across
// them all). The team's only; a client's people get none.
export function useMyActivity(clientId: string | null, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["my-activity", clientId],
    enabled,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<MyActivityRow[]> => {
      const { data, error } = await createClient().rpc("my_activity_feed", {
        p_client_id: clientId,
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

// The clients of the projects I'm part of, for Activity's pills (decided
// directly, 5 Dec 2026: clients, not projects), by name. RLS gives the team
// member exactly the projects they're on.
export function useMyActivityClients(enabled: boolean) {
  return useQuery({
    queryKey: ["my-activity-clients"],
    enabled,
    queryFn: async (): Promise<{ id: string; name: string }[]> => {
      const { data, error } = await createClient().from("projects").select("client_id, clients(name)").is("archived_at", null);
      if (error) throw error;
      const byId = new Map<string, string>();
      for (const p of data ?? []) {
        const name = (p.clients as unknown as { name: string } | null)?.name;
        if (p.client_id && name) byId.set(p.client_id as string, name);
      }
      return [...byId.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
    },
  });
}
