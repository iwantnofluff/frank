"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchProjects } from "@/lib/page-data";

export interface ProjectListRow {
  id: string;
  name: string;
  type: string | null;
  delivery: "scheduled" | "continuous";
  accent_colour: string | null;
  due_on: string | null;
  archived_at: string | null;
  folder_id: string | null;
  // Project Profile (phase46).
  description: string | null;
  // An emoticon from lib/project-icons.ts, or null for the initials (phase56).
  icon: string | null;
  // For sorting by Recently added.
  created_at: string;
}

export function projectsQuery(clientId: string) {
  return queryOptions({
    queryKey: ["projects", clientId],
    queryFn: () => fetchProjects(createClient(), clientId),
    enabled: !!clientId,
  });
}

export function useProjects(clientId: string) {
  return useQuery(projectsQuery(clientId));
}

export interface ClientProjectRow {
  id: string;
  name: string;
  client_id: string;
  // For the header search's type matches ("planner").
  delivery: "scheduled" | "continuous";
  type: string | null;
}

// The live projects of several clients at once — what someone being
// invited to those clients could be put on (phase46).
export function useProjectsOfClients(clientIds: string[]) {
  const ids = [...clientIds].sort();
  return useQuery({
    queryKey: ["projects", "of-clients", ids],
    queryFn: async (): Promise<ClientProjectRow[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("projects")
        .select("id, name, client_id, delivery, type")
        .in("client_id", ids)
        .is("archived_at", null)
        .order("position");
      if (error) throw error;
      return data;
    },
    enabled: ids.length > 0,
  });
}
