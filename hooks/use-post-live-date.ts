"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

export interface PostLiveDate {
  live_at: string;
  source: "instagram" | "manual";
  permalink: string | null;
}

// When a post really went live (phase98/99): found on its client's
// Instagram by Frank, or set by hand with the Live pill. The team's only
// (RLS); a client gets none.
export function usePostLiveDate(creativeId: string | null | undefined) {
  return useQuery({
    queryKey: ["post-live-date", creativeId],
    queryFn: async (): Promise<PostLiveDate | null> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("post_live_dates")
        .select("live_at, source, permalink")
        .eq("creative_id", creativeId!)
        .maybeSingle();
      if (error) throw error;
      return (data as PostLiveDate | null) ?? null;
    },
    enabled: !!creativeId,
  });
}

// How each of these posts went live, for their Feed tiles (phase185):
// "instagram" (found there) or "manual" (set Live by hand); a post that
// hasn't is left out. Anyone who can see the posts, client too.
export function usePostLiveSources(creativeIds: string[]) {
  const key = [...creativeIds].sort();
  return useQuery({
    queryKey: ["post-live-sources", key],
    queryFn: async (): Promise<Map<string, "instagram" | "manual">> => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("post_live_sources", { p_creative_ids: key });
      if (error) throw error;
      return new Map(((data ?? []) as { creative_id: string; source: "instagram" | "manual" }[]).map((r) => [r.creative_id, r.source]));
    },
    enabled: key.length > 0,
  });
}
