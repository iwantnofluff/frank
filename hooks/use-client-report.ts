"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { all } from "@/hooks/use-analytics";
import type { DailyCount, RPost, RProject } from "@/lib/client-report";

export interface ClientReportData {
  projects: RProject[];
  posts: RPost[];
  followers: DailyCount[];
}

// Everything a client's Report reads (phase237/238): the team's only.
// Archived projects are in it, as what they delivered still counts.
export function useClientReport(clientId: string | null | undefined) {
  return useQuery({
    queryKey: ["client-report", clientId],
    enabled: !!clientId,
    // Opened to read out on a call: always today's.
    staleTime: 0,
    queryFn: async (): Promise<ClientReportData> => {
      const s = createClient();
      const [projects, followers] = await Promise.all([
        all((a, b) => s.from("projects").select("id, name, type, delivery, archived_at").eq("client_id", clientId!).order("name").range(a, b)),
        all((a, b) =>
          s.from("instagram_daily_counts").select("on_date, followers_count").eq("client_id", clientId!).not("followers_count", "is", null).order("on_date").range(a, b),
        ),
      ]);
      const ids = projects.map((p) => p.id as string);
      const posts = ids.length
        ? await all((a, b) =>
            s
              .from("creatives")
              .select("id, name, project_id, format, formats, stage, exception, approved_at, scheduled_at, due_on, post_live_dates(live_at, permalink)")
              .in("project_id", ids)
              .is("archived_at", null)
              .order("id")
              .range(a, b),
          )
        : [];
      return {
        projects: projects.map((p) => ({
          id: p.id as string,
          name: p.name as string,
          type: p.type as string | null,
          delivery: p.delivery as RProject["delivery"],
          archived: !!p.archived_at,
        })),
        followers: followers.map((f) => ({ on: f.on_date as string, followers: f.followers_count as number })),
        posts: posts.map((c) => {
          // One a post, so the database gives it on its own, not in a list.
          const live = c.post_live_dates as unknown as { live_at: string; permalink: string | null } | null;
          return {
            id: c.id as string,
            name: c.name as string,
            projectId: c.project_id as string,
            format: (c.formats as string[] | null)?.[0] ?? (c.format as string | null),
            stage: c.stage as number,
            exception: c.exception as string | null,
            approvedAt: c.approved_at as string | null,
            scheduledAt: c.scheduled_at as string | null,
            dueOn: c.due_on as string | null,
            liveAt: live?.live_at ?? null,
            permalink: live?.permalink ?? null,
          };
        }),
      };
    },
  });
}

// The team's notes for the client's next call (phase238).
export function useReportNotes(clientId: string | null | undefined) {
  return useQuery({
    queryKey: ["client-report-notes", clientId],
    enabled: !!clientId,
    queryFn: async (): Promise<string> => {
      const { data, error } = await createClient().from("client_report_notes").select("body").eq("client_id", clientId!).maybeSingle();
      if (error) throw error;
      return (data?.body as string | undefined) ?? "";
    },
  });
}

export function useSaveReportNotes(clientId: string) {
  const qc = useQueryClient();
  const key = ["client-report-notes", clientId];
  return useMutation({
    mutationFn: async (body: string) => {
      const { data, error } = await createClient()
        .from("client_report_notes")
        .upsert({ client_id: clientId, body }, { onConflict: "client_id" })
        .select("body");
      if (error) throw error;
      if (!data?.length) throw new Error("Those notes couldn't be saved");
      return body;
    },
    onSuccess: (body) => qc.setQueryData(key, body),
  });
}
