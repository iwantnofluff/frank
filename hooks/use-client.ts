"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

export interface ClientDetailRow {
  id: string;
  name: string;
  industry: string | null;
  accent_colour: string | null;
  archived_at: string | null;
  logo_asset_id: string | null;
  description: string | null;
  // The sample client (phase145): not counted towards the limits, and
  // removed when sample_expires_at passes (null until the first visit).
  is_sample: boolean;
  sample_expires_at: string | null;
  // Shown first in its language lists (phase191).
  starred_languages: string[];
}

export function useClientDetail(clientId: string) {
  return useQuery({
    queryKey: ["client", clientId],
    queryFn: async (): Promise<ClientDetailRow> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("clients")
        .select("id, name, industry, accent_colour, archived_at, logo_asset_id, description, is_sample, sample_expires_at, starred_languages")
        .eq("id", clientId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });
}

// Starring a language for a client, or taking its star off (phase191):
// anyone on the team with the client (clients_update). A write that changes
// nothing is an error, not a quiet success.
export function useStarLanguage(clientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ language, on }: { language: string; on: boolean }) => {
      const supabase = createClient();
      const current = queryClient.getQueryData<ClientDetailRow>(["client", clientId])?.starred_languages ?? [];
      const next = on ? [...new Set([...current, language])] : current.filter((l) => l !== language);
      const { data, error } = await supabase.from("clients").update({ starred_languages: next }).eq("id", clientId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only the team can star languages.");
      return next;
    },
    onMutate: async ({ language, on }) => {
      await queryClient.cancelQueries({ queryKey: ["client", clientId] });
      queryClient.setQueryData<ClientDetailRow>(["client", clientId], (old) =>
        old
          ? {
              ...old,
              starred_languages: on ? [...new Set([...old.starred_languages, language])] : old.starred_languages.filter((l) => l !== language),
            }
          : old,
      );
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ["client", clientId] });
    },
  });
}
