"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { openCheckout } from "@/lib/billing/paddle-js";
import type { AllowanceStatus } from "@/lib/ai/credits";

// AI request top-ups (phase207). `poll`: after paying, until Paddle's
// notification has added the pack.

// This month's requests by weight, the allowance and the credits left, as
// the AI gate counts them (ai_allowance_status).
export function useAiAllowance(agencyId: string | undefined, poll = false) {
  return useQuery({
    queryKey: ["ai-allowance", agencyId],
    queryFn: async (): Promise<AllowanceStatus> => {
      const { data, error } = await createClient().rpc("ai_allowance_status", { p_agency: agencyId });
      if (error) throw error;
      const row = (data as AllowanceStatus[] | null)?.[0];
      if (!row) throw new Error("Couldn't read this workspace's allowance");
      return row;
    },
    enabled: !!agencyId,
    refetchInterval: poll ? 2000 : false,
  });
}

export interface AiPack {
  id: string;
  requests: number;
  used: number;
  bought_at: string;
  expires_at: string;
}

// The packs bought, the soonest-expiring first (the order they're used in).
export function useAiPacks(enabled: boolean, poll = false) {
  return useQuery({
    queryKey: ["ai-packs"],
    queryFn: async (): Promise<AiPack[]> => {
      const { data, error } = await createClient()
        .from("ai_credit_packs")
        .select("id, requests, used, bought_at, expires_at")
        .order("expires_at")
        .order("bought_at");
      if (error) throw error;
      return data;
    },
    enabled,
    refetchInterval: poll ? 2000 : false,
  });
}

// Buys a pack: Frank makes the Paddle transaction, Paddle's checkout takes
// the card. "paid" once Paddle says so; the pack arrives with its
// notification a moment later.
export function useBuyAiPack(agencyId: string | undefined) {
  return useMutation({
    mutationFn: async (requests: number) => {
      const res = await fetch("/api/billing/ai-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, requests }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't start the checkout");
      return openCheckout(data.transactionId, data.email);
    },
  });
}
