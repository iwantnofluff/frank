"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Approving a post at Client (phase170, direct instruction): the client or
// anyone on the team, from the post's comments. The database checks who may
// and that it's still at Client, moves it to Approved, records who approved
// it, and leaves the comment in their name ("Client Approved" or
// "Approved"), or for the client when the team approves on their behalf.
// A client's own people only when the client's Preferences let them
// (phase171); unknown (still loading) counts as no.
export function canApprovePost(
  c: { stage: number; archived_at?: string | null },
  who: { isStaff: boolean; clientCanApprove: boolean | undefined } = { isStaff: true, clientCanApprove: true },
): boolean {
  if (c.stage !== 4 || c.archived_at) return false;
  return who.isStaff || who.clientCanApprove === true;
}

export function useApprovePost() {
  const queryClient = useQueryClient();
  return useMutation({
    // With client: the team approving on the client's behalf, and where the
    // client said so (phase222); its comment is then the client's.
    mutationFn: async ({ creativeId, client = null }: { creativeId: string; client?: { source: string | null } | null }) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("approve_post", {
        p_creative_id: creativeId,
        p_for_client: !!client,
        p_client_source: client?.source ?? null,
      });
      if (error) throw error;
      return creativeId;
    },
    // Awaited, so the stage, the comments and Client Feedback all show it
    // at once.
    onSuccess: async (creativeId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["creative", creativeId], refetchType: "all" }),
        queryClient.invalidateQueries({ queryKey: ["creatives"], refetchType: "all" }),
        queryClient.invalidateQueries({ queryKey: ["comments", creativeId] }),
        queryClient.invalidateQueries({ queryKey: ["latest-feedback-by-creative"] }),
      ]);
    },
  });
}
