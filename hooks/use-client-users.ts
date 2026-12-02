"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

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
    queryFn: async (): Promise<Record<string, ClientUser[]>> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("memberships")
        .select("client_id, user_id, accepted_at, user:users!memberships_user_id_fkey(name, email)")
        .not("client_id", "is", null)
        .is("removed_at", null);
      if (error) throw error;
      type Row = { client_id: string; user_id: string; accepted_at: string | null; user: { name: string | null; email: string | null } | null };
      const byClient: Record<string, ClientUser[]> = {};
      for (const m of data as unknown as Row[]) {
        (byClient[m.client_id] ??= []).push({
          userId: m.user_id,
          name: m.user?.name || m.user?.email || "Someone",
          accepted: !!m.accepted_at,
        });
      }
      for (const list of Object.values(byClient)) list.sort((a, b) => a.name.localeCompare(b.name));
      return byClient;
    },
    enabled,
  });
}
