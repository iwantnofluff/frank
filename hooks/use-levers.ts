"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { LEVER_COLUMNS, type Lever } from "@/lib/levers";

// The workspace's levers (phase177), switched off ones too, for Settings →
// Knowledge → Levers. The team reads them; Owners and Admins change them
// (framework_levers RLS).
export function useLevers(agencyId: string | undefined) {
  return useQuery({
    queryKey: ["levers", agencyId],
    enabled: !!agencyId,
    queryFn: async (): Promise<Lever[]> => {
      const { data, error } = await createClient()
        .from("framework_levers")
        .select(LEVER_COLUMNS)
        .eq("agency_id", agencyId!)
        .order("framework")
        .order("position")
        .order("name");
      if (error) throw error;
      return (data ?? []) as Lever[];
    },
  });
}

export type LeverDraft = Pick<Lever, "framework" | "name" | "definition" | "applications" | "examples">;

// Adding or changing a lever, or switching it on or off. A refused write
// (not an Owner or Admin) says so rather than looking saved.
export function useSaveLever(agencyId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: string; lever?: LeverDraft; active?: boolean; position?: number }) => {
      const supabase = createClient();
      const change = input.lever ?? { active: input.active };
      const { data, error } = input.id
        ? await supabase
            .from("framework_levers")
            .update({ ...change, updated_at: new Date().toISOString() })
            .eq("id", input.id)
            .select("id")
            .maybeSingle()
        : await supabase
            .from("framework_levers")
            .insert({ ...input.lever, agency_id: agencyId, position: input.position ?? 0 })
            .select("id")
            .maybeSingle();
      if (error) {
        if (error.code === "23505") throw new Error("That framework already has a lever of that name");
        throw error;
      }
      if (!data) throw new Error("Only Owners and Admins can change levers.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["levers", agencyId] }),
  });
}
