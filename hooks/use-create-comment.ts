"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Anchor } from "@/lib/annotations";
import { notifyClientActivity } from "@/lib/notify-client-activity";
import { classifyComment } from "@/lib/ai/classify-comment-client";
import type { CommentRow } from "./use-comments";
import type { MyMembership } from "./use-my-membership";
import type { MyAgency } from "./use-my-agency";

type NewComment = {
  body: string;
  parentId: string | null;
  visibility: "private" | "public";
  creativeVersionId?: string | null;
  copyVersionId?: string | null;
  // The VO and Text on Image versions showing (phase161).
  voiceoverVersionId?: string | null;
  slideTextVersionId?: string | null;
  anchor?: Anchor | null;
  mentions?: string[];
  forClient?: boolean;
  clientSource?: string | null;
  // Kept out of Slack when false (phase162).
  sendToSlack?: boolean;
};

export function useCreateComment(creativeId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      body,
      parentId,
      visibility,
      creativeVersionId = null,
      copyVersionId = null,
      voiceoverVersionId = null,
      slideTextVersionId = null,
      anchor = null,
      mentions = [],
      forClient = false,
      clientSource = null,
      sendToSlack = true,
    }: {
      body: string;
      parentId: string | null;
      visibility: "private" | "public";
      // Which version this comment was written against — recorded so the
      // UI can grey out feedback that refers to a version nobody is
      // looking at any more. Null for a general, un-anchored comment.
      creativeVersionId?: string | null;
      copyVersionId?: string | null;
      // The VO and Text on Image versions showing (phase161).
      voiceoverVersionId?: string | null;
      slideTextVersionId?: string | null;
      anchor?: Anchor | null;
      // The team it @mentions (phase138): each gets a notice in the bell.
      mentions?: string[];
      // Logged for the client (phase149): the team only.
      forClient?: boolean;
      clientSource?: string | null;
      // Kept out of Slack when false (phase162).
      sendToSlack?: boolean;
    }) => {
      const supabase = createClient();
      // The session already on this device, not a round trip to ask.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error("Not signed in");

      // agency_id is derived server-side from creative_id; visibility for a
      // client-side author is force-corrected to 'public' there too — this
      // is what the author sees requested, not what's guaranteed to land.
      const { data, error } = await supabase
        .from("comments")
        .insert({
          creative_id: creativeId,
          parent_id: parentId,
          author_id: user.id,
          body,
          visibility,
          creative_version_id: creativeVersionId,
          copy_version_id: copyVersionId,
          voiceover_version_id: voiceoverVersionId,
          slide_text_version_id: slideTextVersionId,
          anchor,
          mentions,
          for_client: forClient,
          client_source: forClient ? clientSource : null,
          // Only when kept out: the column's default sends it (phase162).
          ...(sendToSlack ? {} : { send_to_slack: false }),
        })
        .select("id")
        .single();

      if (error) throw error;
      classifyComment(data.id);
      // A client's own people comment here too (phase80).
      notifyClientActivity(creativeId);
      return data.id as string;
    },
    // Shown at once (direct instruction: no wait for the comment to appear
    // where it was made), in place until the saved one replaces it; taken
    // back out if the save fails.
    onMutate: async (input: NewComment) => {
      const key = ["comments", creativeId];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<CommentRow[]>(key);
      const user = queryClient.getQueryData<{ id: string; email?: string }>(["current-user"]);
      const profile = queryClient
        .getQueriesData<{ name: string | null; avatar_asset_id: string | null }>({ queryKey: ["my-profile"] })
        .map(([, d]) => d)
        .find(Boolean);
      // Read with the agency (useMyAgency), or on its own on a legacy address.
      const membership = [
        ...queryClient.getQueriesData<MyAgency | null>({ queryKey: ["my-agency"] }).map(([, d]) => d?.membership),
        ...queryClient.getQueriesData<MyMembership | null>({ queryKey: ["my-membership"] }).map(([, d]) => d),
      ].find(Boolean);
      const isClient = !!membership?.client_id;
      const shown: CommentRow = {
        id: `pending-${Date.now()}`,
        parent_id: input.parentId,
        author_id: user?.id ?? null,
        guest_name: null,
        body: input.body,
        // A client's comment is always public (the database makes it so).
        visibility: isClient ? "public" : input.visibility,
        anchor: input.anchor ?? null,
        creative_version_id: input.creativeVersionId ?? null,
        copy_version_id: input.copyVersionId ?? null,
        voiceover_version_id: input.voiceoverVersionId ?? null,
        slide_text_version_id: input.slideTextVersionId ?? null,
        resolved_at: null,
        closed: false,
        closed_reason: null,
        resolved_by_name: null,
        created_at: new Date().toISOString(),
        edited_at: null,
        mentions: input.mentions ?? [],
        for_client: !!input.forClient,
        client_source: input.forClient ? (input.clientSource ?? null) : null,
        author: { name: profile?.name ?? user?.email ?? "You", avatar_asset_id: profile?.avatar_asset_id ?? null },
        from: isClient || input.forClient ? "client" : "agency",
      };
      queryClient.setQueryData<CommentRow[]>(key, [...(previous ?? []), shown]);
      return { previous, pendingId: shown.id };
    },
    // Saved: the placeholder becomes the comment at once, or goes if the
    // live connection has already added it (applyLiveComment), so it never
    // shows twice while the reload below catches up.
    onSuccess: (id, _input, context) => {
      queryClient.setQueryData<CommentRow[]>(["comments", creativeId], (list) => {
        if (!list || !context?.pendingId) return list;
        return list.some((c) => c.id === id)
          ? list.filter((c) => c.id !== context.pendingId)
          : list.map((c) => (c.id === context.pendingId ? { ...c, id } : c));
      });
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(["comments", creativeId], context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["comments", creativeId] });
      // The table's Client Feedback column, when it's the client's.
      void queryClient.invalidateQueries({ queryKey: ["latest-feedback-by-creative"] });
      // The Board's count on its card.
      void queryClient.invalidateQueries({ queryKey: ["comment-counts"] });
    },
  });
}
