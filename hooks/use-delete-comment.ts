"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Deleting a comment (phase97): Owners and the Primary Owner, anyone's
// comment, its replies going with it (decided directly). Its author, their
// own (phase215, decided directly 11 Dec 2026), that alone: its replies
// stay, under "Comment deleted". Marked deleted, not removed, as the
// schema allows; every reader leaves those out. The
// comments_delete_owners_only trigger refuses anyone else.
export function useDeleteComment(creativeId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ commentId, withReplies }: { commentId: string; withReplies: boolean }) => {
      const supabase = createClient();
      // A blocked update returns no rows rather than an error, so the rows
      // are asked back, and the comment itself must be among them.
      const { data, error } = await supabase
        .from("comments")
        .update({ deleted_at: new Date().toISOString() })
        .or(withReplies ? `id.eq.${commentId},parent_id.eq.${commentId}` : `id.eq.${commentId}`)
        .is("deleted_at", null)
        .select("id");
      if (error) throw error;
      if (!data?.some((row) => row.id === commentId)) throw new Error("Only its author or an Owner can delete a comment.");
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["comments", creativeId] }),
        // The table's Client Feedback column, which showed it.
        queryClient.invalidateQueries({ queryKey: ["latest-feedback-by-creative"] }),
        // The Board's count on its card.
        queryClient.invalidateQueries({ queryKey: ["comment-counts"] }),
      ]),
  });
}
