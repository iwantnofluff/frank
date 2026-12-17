"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Duplicate (phase187, decided directly): each ticked post copied, named
// "<name> (Copy)", keeping its status, formats, dates, team, brief and
// language; nothing made for it (artwork, copy, Text on Image, VO) comes
// across. The database does the copying as the person asking, so the
// posts' own rules decide who may: the team, never a client.
export function useDuplicateCreatives(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (creativeIds: string[]) => {
      const { data, error } = await createClient().rpc("duplicate_creatives", { p_creative_ids: creativeIds });
      if (error) throw error;
      const made = (data as string[] | null) ?? [];
      if (made.length !== creativeIds.length) throw new Error("Some of those posts couldn't be duplicated.");
      return made;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["creatives", projectId] }),
  });
}

// A post's language from the table (phase187): one of lib/languages.ts, or
// none. The team's, as any change to a post is.
export function useSetCreativeLanguage(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ creativeId, language }: { creativeId: string; language: string | null }) => {
      const { data, error } = await createClient().from("creatives").update({ language }).eq("id", creativeId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("You don't have permission to change this post.");
    },
    onSuccess: (_d, { creativeId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["creatives", projectId] }),
        queryClient.invalidateQueries({ queryKey: ["creative", creativeId] }),
      ]),
  });
}

// A Meta ad's numbers of captions and headlines, from its Brief (phase224,
// decided directly, 17 Dec 2026): 1 to 10 each, the Content tab and
// everything after following them. Checks the write landed.
export function useSetCreativeVariantCounts(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ creativeId, captions, headlines }: { creativeId: string; captions: number; headlines: number }) => {
      const { data, error } = await createClient()
        .from("creatives")
        .update({ caption_count: captions, headline_count: headlines })
        .eq("id", creativeId)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("You don't have permission to change this post.");
    },
    onSuccess: (_d, { creativeId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["creatives", projectId] }),
        queryClient.invalidateQueries({ queryKey: ["creative", creativeId] }),
      ]),
  });
}
