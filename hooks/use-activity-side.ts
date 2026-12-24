"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useMyAgency } from "@/hooks/use-my-agency";
import { saysSide } from "@/lib/project-activity";
import type { ActivityRow } from "@/hooks/use-project-activity";

// Where whoever did an Activity line is from: the agency for its team
// (people since taken off included), the client for its own people and
// guests. Null when the line doesn't say, or until it's known.
export function useActivitySide() {
  const { data: agency } = useMyAgency();
  const { data: team } = useQuery({
    queryKey: ["team-user-ids", agency?.agencyId],
    enabled: !!agency,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await createClient().from("memberships").select("user_id").eq("agency_id", agency!.agencyId).is("client_id", null);
      if (error) throw error;
      return (data ?? []).map((m) => m.user_id as string);
    },
  });
  return (row: ActivityRow, clientName: string | null): string | null => {
    if (!saysSide(row) || !agency || !team) return null;
    return row.by_user && team.includes(row.by_user) ? agency.name : clientName;
  };
}
