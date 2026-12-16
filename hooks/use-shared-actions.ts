"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { notifyClientActivity } from "@/lib/notify-client-activity";
import { classifyComment } from "@/lib/ai/classify-comment-client";
import { useGuestEditKeysStore } from "@/store/guest-edit-keys-store";
import type { SharedReviewResult as SharedReviewData } from "./use-shared-review";
import type { PinAnchor, RegionAnchor } from "@/lib/annotations";
import { toggledLink, type ReactionKind } from "@/lib/comment-reactions";

interface ActionResult {
  status: string;
  invalid?: boolean;
  // Present on a successful comment insert (submit_shared_comment/
  // submit_shared_approval/submit_shared_request_changes all return it) —
  // triggers a fire-and-forget classification, never awaited.
  comment_id?: string;
}

export function useSubmitSharedComment(token: string, passcode: string | null) {
  const queryClient = useQueryClient();
  const setEditKey = useGuestEditKeysStore((s) => s.setKey);

  return useMutation({
    mutationFn: async (input: {
      creativeId: string;
      body: string;
      guestName: string;
      guestEmail: string;
      // A moment in the video, in seconds (phase34).
      atSeconds?: number | null;
      // Which carousel slide, when the video is one of several (phase35),
      // or the pin or area is on one of several (phase184).
      slide?: number | null;
      // A pin or area on the artwork (phase184); the database numbers it.
      mark?: PinAnchor | RegionAnchor | null;
    }): Promise<ActionResult & { editKey?: string }> => {
      const supabase = createClient();
      // The comment's edit key (phase75), kept in this browser once saved.
      const editKey = crypto.randomUUID() + crypto.randomUUID();
      const { data, error } = await supabase.rpc("submit_shared_comment", {
        p_token: token,
        p_passcode: passcode,
        p_creative_id: input.creativeId,
        p_body: input.body,
        p_guest_name: input.guestName,
        p_guest_email: input.guestEmail,
        // Only sent when there is one, so a comment without a moment is the
        // same call as before.
        ...(input.atSeconds != null ? { p_at_seconds: Math.round(input.atSeconds * 100) / 100 } : {}),
        ...((input.atSeconds != null || input.mark) && input.slide != null ? { p_slide: input.slide } : {}),
        ...(input.mark
          ? {
              p_mark:
                input.mark.type === "pin"
                  ? { type: "pin", x: input.mark.x, y: input.mark.y }
                  : { type: "region", x: input.mark.x, y: input.mark.y, w: input.mark.w, h: input.mark.h },
            }
          : {}),
        p_edit_key: editKey,
      });
      if (error) throw error;
      return { ...(data as ActionResult), editKey };
    },
    // Shown at once, under the guest's name (direct instruction), until the
    // reload brings the saved one; taken back out if it isn't saved.
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["shared-review", token] });
      const previous = queryClient.getQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] });
      queryClient.setQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] }, (data) => {
        if (!data || data.status !== "ok") return data;
        return {
          ...data,
          creatives: data.creatives.map((c) =>
            c.id !== input.creativeId
              ? c
              : {
                  ...c,
                  comments: [
                    ...c.comments,
                    {
                      id: `pending-${Date.now()}`,
                      author_name: input.guestName,
                      from_client: true,
                      body: input.body,
                      created_at: new Date().toISOString(),
                      // Drawn where it was placed until the reload brings
                      // the saved one, numbered by the database.
                      on_shown_version: !!input.mark,
                      anchor: input.mark
                        ? { ...input.mark, ...(input.slide != null ? { slide: input.slide } : {}) }
                        : input.atSeconds != null
                          ? { type: "time", t: input.atSeconds, ...(input.slide != null ? { slide: input.slide } : {}) }
                          : null,
                    },
                  ],
                },
          ),
        };
      });
      return { previous };
    },
    onError: (_error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
    },
    onSuccess: (result, input, context) => {
      if (result.status === "ok") {
        if (result.comment_id) {
          if (result.editKey) setEditKey(result.comment_id, result.editKey);
          classifyComment(result.comment_id);
          notifyClientActivity(input.creativeId);
        }
      } else {
        for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["shared-review", token] });
    },
  });
}

// A guest edits their own comment (phase75), with the key it was made
// with; shown changed at once, put back if it isn't saved.
export function useEditSharedComment(token: string, passcode: string | null) {
  const queryClient = useQueryClient();
  const keys = useGuestEditKeysStore((s) => s.keys);

  return useMutation({
    mutationFn: async (input: { commentId: string; body: string }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("edit_shared_comment", {
        p_token: token,
        p_passcode: passcode,
        p_comment_id: input.commentId,
        p_edit_key: keys[input.commentId] ?? null,
        p_body: input.body,
      });
      if (error) throw error;
      const result = data as ActionResult;
      if (result.status !== "ok") throw new Error("Couldn't save the change");
      return result;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["shared-review", token] });
      const previous = queryClient.getQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] });
      queryClient.setQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] }, (data) => {
        if (!data || data.status !== "ok") return data;
        return {
          ...data,
          creatives: data.creatives.map((c) => ({
            ...c,
            comments: c.comments.map((m) =>
              m.id === input.commentId ? { ...m, body: input.body.trim(), edited_at: new Date().toISOString() } : m,
            ),
          })),
        };
      });
      return { previous };
    },
    onError: (_error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["shared-review", token] });
    },
  });
}

// A guest deletes their own comment (phase215, decided directly 11 Dec
// 2026), with the key it was made with, as editing; gone from the list at
// once, put back if it isn't deleted. Replies to it stay.
export function useDeleteSharedComment(token: string, passcode: string | null) {
  const queryClient = useQueryClient();
  const keys = useGuestEditKeysStore((s) => s.keys);

  return useMutation({
    mutationFn: async (commentId: string) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("delete_shared_comment", {
        p_token: token,
        p_passcode: passcode,
        p_comment_id: commentId,
        p_edit_key: keys[commentId] ?? null,
      });
      if (error) throw error;
      const result = data as ActionResult;
      if (result.status !== "ok") throw new Error("Couldn't delete it");
      return result;
    },
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey: ["shared-review", token] });
      const previous = queryClient.getQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] });
      queryClient.setQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] }, (data) => {
        if (!data || data.status !== "ok") return data;
        return {
          ...data,
          creatives: data.creatives.map((c) => ({ ...c, comments: c.comments.filter((m) => m.id !== commentId) })),
        };
      });
      return { previous };
    },
    onError: (_error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["shared-review", token] });
    },
  });
}

export function useSubmitSharedApproval(token: string, passcode: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      creativeId: string;
      guestName: string;
      guestEmail: string;
    }): Promise<ActionResult> => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("submit_shared_approval", {
        p_token: token,
        p_passcode: passcode,
        p_creative_id: input.creativeId,
        p_guest_name: input.guestName,
        p_guest_email: input.guestEmail,
      });
      if (error) throw error;
      return data as ActionResult;
    },
    // Approved on screen the moment it's clicked (direct instruction): the
    // cached post is marked approved before the call, so the button can't
    // read "Approve" again while the page catches up, and is put back if
    // the approval doesn't go through. The database also counts it once
    // (phase53).
    onMutate: async (input) => {
      const key = ["shared-review", token, passcode];
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<SharedReviewData>(key);
      queryClient.setQueryData<SharedReviewData>(key, (old) =>
        old && old.status === "ok"
          ? {
              ...old,
              creatives: old.creatives.map((c) =>
                c.id === input.creativeId ? { ...c, approved_at: new Date().toISOString(), exception: null } : c,
              ),
            }
          : old,
      );
      return { before };
    },
    onError: (_error, _input, context) => {
      if (context?.before) queryClient.setQueryData(["shared-review", token, passcode], context.before);
    },
    onSuccess: (result, input, context) => {
      if (result.status === "ok") {
        queryClient.invalidateQueries({ queryKey: ["shared-review", token] });
        if (result.comment_id) classifyComment(result.comment_id);
        notifyClientActivity(input.creativeId);
      } else if (context?.before) {
        queryClient.setQueryData(["shared-review", token, passcode], context.before);
      }
    },
  });
}

// The alternative to approval — posts the guest's own feedback as a comment
// and sets the creative's real exception status to 'changes_requested', so
// it shows up that way throughout the internal app too, not just in this
// thread (see the migration's own comment).
export function useSubmitSharedRequestChanges(token: string, passcode: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      creativeId: string;
      body: string;
      guestName: string;
      guestEmail: string;
    }): Promise<ActionResult> => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("submit_shared_request_changes", {
        p_token: token,
        p_passcode: passcode,
        p_creative_id: input.creativeId,
        p_body: input.body,
        p_guest_name: input.guestName,
        p_guest_email: input.guestEmail,
      });
      if (error) throw error;
      return data as ActionResult;
    },
    onSuccess: (result, input) => {
      if (result.status === "ok") {
        queryClient.invalidateQueries({ queryKey: ["shared-review", token] });
        if (result.comment_id) classifyComment(result.comment_id);
        notifyClientActivity(input.creativeId);
      }
    },
  });
}

// Create an account, from the link (direct instruction): "check" says what
// the chosen name needs (a new password, or their own), "send" sets the
// password and emails the activation link (app/api/shared-review/account).
// Optional; nothing about commenting depends on it.
export type AccountRequestStatus =
  | "new"
  | "existing"
  | "sent"
  | "short_password"
  | "already_sent"
  | "has_account"
  | "not_invited"
  | "not_found"
  | "error";

export function useRequestSharedAccount(token: string, passcode: string | null) {
  return useMutation({
    mutationFn: async (input: {
      email: string;
      step: "check" | "send";
      password?: string;
      back?: string;
    }): Promise<AccountRequestStatus> => {
      const res = await fetch("/api/shared-review/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, passcode, ...input }),
      });
      const data = (await res.json().catch(() => null)) as { status?: AccountRequestStatus } | null;
      return data?.status ?? "error";
    },
  });
}

// A guest's thumbs up or down on a comment (phase223), as the contact they
// picked; shown at once, put back if it isn't saved.
export function useToggleSharedReaction(token: string, passcode: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { creativeId: string; commentId: string; kind: ReactionKind; guestName: string; guestEmail: string }): Promise<ActionResult> => {
      const { data, error } = await createClient().rpc("toggle_shared_comment_reaction", {
        p_token: token,
        p_passcode: passcode,
        p_comment_id: input.commentId,
        p_kind: input.kind,
        p_guest_email: input.guestEmail,
      });
      if (error) throw error;
      return data as ActionResult;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["shared-review", token] });
      const previous = queryClient.getQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] });
      queryClient.setQueriesData<SharedReviewData>({ queryKey: ["shared-review", token] }, (data) => {
        if (!data || data.status !== "ok") return data;
        return {
          ...data,
          creatives: data.creatives.map((c) =>
            c.id !== input.creativeId
              ? c
              : {
                  ...c,
                  comments: c.comments.map((m) =>
                    m.id === input.commentId ? { ...m, reactions: toggledLink(m.reactions, input.kind, input.guestName) } : m,
                  ),
                },
          ),
        };
      });
      return { previous };
    },
    onError: (_error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
    },
    onSuccess: (result, _input, context) => {
      if (result.status !== "ok") for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["shared-review", token] });
    },
  });
}
