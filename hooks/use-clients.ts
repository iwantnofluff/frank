"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchClients } from "@/lib/page-data";

export interface ClientRow {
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
  // When it was added, for Clients' Date Added order (7 Dec 2026).
  created_at?: string;
}

export function clientsQuery() {
  return queryOptions({
    queryKey: ["clients"],
    queryFn: () => fetchClients(createClient()),
  });
}

export function useClients() {
  return useQuery(clientsQuery());
}
