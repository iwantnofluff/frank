"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchClientListStats } from "@/lib/page-data";

export interface ClientListStats {
  activeProjectCount: number;
  // Most recent creatives.created_at across a client's active projects —
  // the closest real, schema-backed proxy to "activity" this app has (no
  // separate activity-log table exists, same trade-off already made for
  // the client workspace's own "Campaigns" stat).
  lastActivityAt: string | null;
}

// Dashboard's "Projects" and "Last Activity" columns. Counted in the
// database (client_list_stats, phase133), as the person asking, so RLS
// (clients_select/projects_select/creatives_select) scopes it exactly as
// the three plain reads it replaced did; those downloaded every post's
// date, and stopped at 1,000. They stay as the fallback for a database
// that doesn't have the function yet. Not waiting on the agency: nothing
// here filters by it.
export function clientListStatsQuery() {
  return queryOptions({
    queryKey: ["client-list-stats"],
    queryFn: () => fetchClientListStats(createClient()),
  });
}

export function useClientListStats() {
  return useQuery(clientListStatsQuery());
}
