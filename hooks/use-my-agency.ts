"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchMyAgency } from "@/lib/page-data";
import { useCurrentUser } from "./use-current-user";
import type { MyMembership } from "./use-my-membership";

export interface MyAgency {
  agencyId: string;
  name: string;
  clientLimit: number | null;
  seatLimit: number | null;
  plan: string;
  subdomain: string | null;
  trialEndsAt: string | null;
  storageLimit: number | null;
  // The same row's role, for useMyMembership: one read, not a second
  // request waiting on this one.
  membership: MyMembership;
}

// The agency-scoped settings pages (format directions, and eventually the
// rest of Settings) assume a staff member belongs to one agency — true for
// everyone until an agency switcher exists. Prefers a staff (client_id
// null) membership if the user has more than one row.
export function myAgencyQuery(userId: string | undefined) {
  return {
    queryKey: ["my-agency", userId],
    queryFn: () => fetchMyAgency(createClient(), userId!),
    // Changes only through Settings, whose saves refresh it.
    staleTime: 5 * 60_000,
  };
}

export function useMyAgency() {
  const { data: user } = useCurrentUser();
  return useQuery({ ...myAgencyQuery(user?.id), enabled: !!user?.id });
}
