"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchAgencyCreativeStats } from "@/lib/page-data";

export interface AgencyCreativeStats {
  liveProjects: number;
  waitingOnApproval: number;
  feedbackToAction: number;
}

// Dashboard's three previously-unpopulated .stat cards. No agency_id filter
// on either query — RLS (creatives_select/projects_select) already scopes
// both to the caller's own agency; adding one here would be redundant and
// could mask a policy that's actually wrong (frank-conventions). Verified
// empirically, not just assumed — see
// docs/agency-creative-stats-verification.md.
//
// Counted in the database (creative_stage_counts, phase133), as the
// person asking: their own row rules decide what's counted, as the plain
// selects this replaced did. Those selects downloaded every post's stage,
// which grew with the workspace and stopped at 1,000 rows (a silent
// undercount past that). They stay as the fallback for a database that
// doesn't have the function yet. Not waiting on the agency: nothing here
// filters by it.
export function agencyCreativeStatsQuery() {
  return queryOptions({
    queryKey: ["agency-creative-stats"],
    queryFn: () => fetchAgencyCreativeStats(createClient()),
  });
}

export function useAgencyCreativeStats() {
  return useQuery(agencyCreativeStatsQuery());
}
