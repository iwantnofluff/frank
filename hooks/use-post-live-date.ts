"use client";

import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

export interface PostLiveDate {
  live_at: string;
  // Found on Instagram, set Live by hand, or entered as its Live Date
  // (phase208).
  source: "instagram" | "manual" | "entered";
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

// Each of these posts' live dates, for a table's Live Date column
// (phase208). The team's only (RLS); a post with none is left out.
export function postLiveDatesQuery(creativeIds: string[]) {
  const key = [...creativeIds].sort();
  return queryOptions({
    queryKey: ["post-live-dates", key],
    queryFn: async (): Promise<Map<string, PostLiveDate>> => {
      const { data, error } = await createClient()
        .from("post_live_dates")
        .select("creative_id, live_at, source, permalink")
        .in("creative_id", key);
      if (error) throw error;
      return new Map(((data ?? []) as (PostLiveDate & { creative_id: string })[]).map(({ creative_id, ...d }) => [creative_id, d]));
    },
    enabled: key.length > 0,
  });
}

export function usePostLiveDates(creativeIds: string[]) {
  return useQuery({ ...postLiveDatesQuery(creativeIds), placeholderData: keepPreviousData });
}

// The team enters a post's Live Date, or clears it (phase208): its one
// live date, unless Frank found it on Instagram.
export function useSetPostLiveDate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ creativeId, on }: { creativeId: string; on: string | null }) => {
      const { error } = await createClient().rpc("set_post_live_date", { p_creative_id: creativeId, p_on: on });
      if (error) throw error;
    },
    onSuccess: async (_d, { creativeId }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["post-live-dates"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["post-live-date", creativeId], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["post-live-sources"] }),
      ]);
    },
  });
}
