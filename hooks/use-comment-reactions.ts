"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { groupReactions, toggled, NO_REACTIONS, type CommentReactions, type ReactionKind } from "@/lib/comment-reactions";

// A post's comments' thumbs (phase223): each comment's by name, and the
// viewer's own. RLS gives only those on comments the viewer can see. Names
// in a second query, as the comments' authors are (use-comments.ts).
export function useCommentReactions(creativeId: string, viewerId: string | undefined) {
  return useQuery({
    queryKey: ["comment-reactions", creativeId, viewerId ?? null],
    enabled: !!creativeId,
    queryFn: async (): Promise<Map<string, CommentReactions>> => {
      const supabase = createClient();
      const { data: rows, error } = await supabase
        .from("comment_reactions")
        .select("comment_id, user_id, guest_name, kind, created_at")
        .eq("creative_id", creativeId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      const userIds = [...new Set(rows.map((r) => r.user_id).filter((id): id is string => !!id))];
      let names = new Map<string, string>();
      if (userIds.length) {
        const { data: users, error: usersError } = await supabase.from("users").select("id, name").in("id", userIds);
        if (usersError) throw usersError;
        names = new Map(users.map((u) => [u.id as string, (u.name as string) || "Someone"]));
      }
      return groupReactions(
        rows.map((r) => ({
          comment_id: r.comment_id as string,
          kind: r.kind as ReactionKind,
          name: r.user_id ? (names.get(r.user_id as string) ?? "Someone") : ((r.guest_name as string) ?? "Someone"),
          key: (r.user_id as string) ?? "",
        })),
        viewerId ?? null,
      );
    },
  });
}

// Kept live: a thumb pressed on one screen shows on another.
export function useLiveCommentReactions(creativeId: string, enabled = true) {
  useLiveUpdates(
    `comment-reactions:${creativeId}`,
    [{ table: "comment_reactions", filter: `creative_id=eq.${creativeId}` }],
    [["comment-reactions", creativeId]],
    enabled && !!creativeId,
  );
}

// Pressing one: shown at once, put back if it isn't saved.
export function useToggleCommentReaction(creativeId: string, viewerId: string | undefined, myName: string) {
  const queryClient = useQueryClient();
  const key = ["comment-reactions", creativeId, viewerId ?? null];
  return useMutation({
    mutationFn: async ({ commentId, kind }: { commentId: string; kind: ReactionKind }) => {
      const { error } = await createClient().rpc("toggle_comment_reaction", { p_comment_id: commentId, p_kind: kind });
      if (error) throw error;
    },
    onMutate: async ({ commentId, kind }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Map<string, CommentReactions>>(key);
      if (previous) {
        const next = new Map(previous);
        next.set(commentId, toggled(previous.get(commentId) ?? NO_REACTIONS, kind, myName));
        queryClient.setQueryData(key, next);
      }
      return { previous };
    },
    onError: (_e, _v, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["comment-reactions", creativeId] }),
  });
}
