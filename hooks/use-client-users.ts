"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchClientUsers } from "@/lib/page-data";

export interface ClientUser {
  userId: string;
  name: string;
  accepted: boolean;
}

// Every client's own people (Client role), by client, for the Clients
// table's Client Users column (direct instruction, 2 Dec 2026). The team
// reads their workspace's memberships (memberships_select); RLS scopes it.
export function useClientUsers(enabled: boolean) {
  return useQuery({
    queryKey: ["client-users"],
    queryFn: () => fetchClientUsers(createClient()),
    enabled,
  });
}
