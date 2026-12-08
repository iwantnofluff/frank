"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { AgencyRole } from "@/lib/roles";

export type InviteStatus =
  | { status: "not_found" | "expired" | "accepted" }
  | {
      status: "ok";
      email: string;
      agencyName: string;
      role: AgencyRole;
      // A Client invite (phase44): the client they're from.
      clientName: string | null;
      firstName: string | null;
      lastName: string | null;
      needsPassword: boolean;
    };

export function useInvite(token: string) {
  return useQuery({
    queryKey: ["invite", token],
    queryFn: async (): Promise<InviteStatus> => {
      const res = await fetch("/api/invite/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok && !data.status) throw new Error("Couldn't load this invite");
      return data;
    },
    retry: false,
  });
}

export function useAcceptInvite(token: string) {
  return useMutation({
    mutationFn: async (input: {
      first_name?: string;
      last_name?: string;
      designation?: string;
      bio?: string;
      team_role?: string;
      password?: string;
    }) => {
      const res = await fetch("/api/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...input }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't accept the invite");
      return data as { email: string; agencyId: string; needsPassword: boolean };
    },
  });
}

// Activating an account made from a review link, once logged in with its
// password (app/api/invite/activate).
export function useActivateInvite(token: string) {
  return useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/invite/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't activate your account");
      return data as { clientId: string | null };
    },
  });
}
