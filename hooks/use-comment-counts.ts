"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// How many comments each post has (direct instruction, 13 Dec 2026: the
// Board's cards show it), batched for the whole view in one query. Counted
// as the post's page counts them: every comment the reader can see,
// replies and resolved ones included, deleted ones not (phase97).
export function useCommentCounts(creativeIds: string[]) {
  const key = [...creativeIds].sort().join(",");
  return useQuery({
    queryKey: ["comment-counts", key],
    queryFn: async (): Promise<Record<string, number>> => {
      const supabase = createClient();
      const { data, error } = await supabase.from("comments").select("creative_id").in("creative_id", creativeIds).is("deleted_at", null);
      if (error) throw error;
      const counts: Record<string, number> = {};
      for (const r of data) counts[r.creative_id as string] = (counts[r.creative_id as string] ?? 0) + 1;
      return counts;
    },
    enabled: creativeIds.length > 0,
  });
}
