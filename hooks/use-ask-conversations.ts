"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Ask Frank's conversations (phase204, decided directly 7 Dec 2026): your
// own, kept on your account until you delete them, newest first. RLS keeps
// them to you; the route (app/api/ai/ask-frank) saves each question and
// answer.
export interface AskConversation {
  id: string;
  title: string;
  updated_at: string;
}
export interface AskMessage {
  role: "user" | "frank";
  body: string;
  counted: boolean;
}

export function useAskConversations(agencyId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["ask-conversations", agencyId],
    enabled: !!agencyId && enabled,
    queryFn: async (): Promise<AskConversation[]> => {
      const { data, error } = await createClient()
        .from("ask_conversations")
        .select("id, title, updated_at")
        .eq("agency_id", agencyId!)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

// A conversation's questions and answers, in order, to carry on with.
export function useOpenAskConversation() {
  return useMutation({
    mutationFn: async (id: string): Promise<AskMessage[]> => {
      const { data, error } = await createClient()
        .from("ask_messages")
        .select("role, body, counted")
        .eq("conversation_id", id)
        .order("created_at")
        .order("role", { ascending: false });
      if (error) throw error;
      return data as AskMessage[];
    },
  });
}

export function useRenameAskConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      const { data, error } = await createClient().from("ask_conversations").update({ title }).eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("That conversation isn't there any more.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ask-conversations"] }),
  });
}

export function useDeleteAskConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await createClient().from("ask_conversations").delete().eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("That conversation isn't there any more.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ask-conversations"] }),
  });
}
