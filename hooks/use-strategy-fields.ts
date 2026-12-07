"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

export interface StrategyField {
  id: string;
  label: string;
  hint: string | null;
  position: number;
}

// The workspace's own Strategy fields (phase197, decided directly 7 Dec
// 2026), after Objective to Notes on every client's months, in order.
// Anyone in the workspace reads them; Owners and Admins change them in
// Workspace Settings → Knowledge → Strategy Fields.
export function useStrategyFields(enabled = true) {
  return useQuery({
    queryKey: ["strategy-fields"],
    enabled,
    queryFn: async (): Promise<StrategyField[]> => {
      const { data, error } = await createClient().from("strategy_fields").select("id, label, hint, position").order("position").order("created_at");
      if (error) throw error;
      return (data ?? []) as StrategyField[];
    },
  });
}

const DENIED = "Only Owners and Admins can change the Strategy fields.";

function plain(error: { code?: string; message: string }): Error {
  if (error.code === "23505") return new Error("There's already a field with that name.");
  return error as Error;
}

function useFieldMutation<T>(run: (input: T) => Promise<unknown[] | null>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      const rows = await run(input);
      if (!rows?.length) throw new Error(DENIED);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["strategy-fields"], refetchType: "all" });
      // A month's filled fields come named from the fields.
      await queryClient.invalidateQueries({ queryKey: ["monthly-strategies"] });
    },
  });
}

export function useAddStrategyField(agencyId: string | undefined) {
  return useFieldMutation(async (input: { label: string; hint: string | null; position: number }) => {
    const { data, error } = await createClient()
      .from("strategy_fields")
      .insert({ agency_id: agencyId, ...input })
      .select("id");
    if (error) throw plain(error);
    return data;
  });
}

export function useUpdateStrategyField() {
  return useFieldMutation(async (input: { id: string; label?: string; hint?: string | null }) => {
    const { id, ...change } = input;
    const { data, error } = await createClient().from("strategy_fields").update(change).eq("id", id).select("id");
    if (error) throw plain(error);
    return data;
  });
}

// Two neighbours trade places.
export function useSwapStrategyFields() {
  return useFieldMutation(async (input: { a: StrategyField; b: StrategyField }) => {
    const supabase = createClient();
    const [pa, pb] = input.a.position === input.b.position ? [0, 1] : [input.a.position, input.b.position];
    const first = await supabase.from("strategy_fields").update({ position: pb }).eq("id", input.a.id).select("id");
    if (first.error) throw first.error;
    const second = await supabase.from("strategy_fields").update({ position: pa }).eq("id", input.b.id).select("id");
    if (second.error) throw second.error;
    return (first.data?.length ?? 0) + (second.data?.length ?? 0) === 2 ? second.data : [];
  });
}

// No longer shown or given to Frank; what was written in it stays on the
// months, unread.
export function useDeleteStrategyField() {
  return useFieldMutation(async (id: string) => {
    const { data, error } = await createClient().from("strategy_fields").delete().eq("id", id).select("id");
    if (error) throw error;
    return data;
  });
}
