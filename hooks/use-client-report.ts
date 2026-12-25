"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { all } from "@/hooks/use-analytics";
import { REPORT_POST_SELECT, toReportPost, type DailyCount, type Period, type RPost, type RProject, type Snapshot } from "@/lib/client-report";
import type { Figures } from "@/lib/post-results";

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
              .select(REPORT_POST_SELECT)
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
        posts: posts.map(toReportPost),
      };
    },
  });
}

// A post's typed figures or its analysis (phase239): whichever is given.
export function useSavePostResults(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, ...patch }: { postId: string; typed?: Figures; analysis?: string }) => {
      const { data, error } = await createClient()
        .from("post_results")
        .upsert({ creative_id: postId, ...patch }, { onConflict: "creative_id" })
        .select("creative_id");
      if (error) throw error;
      if (!data?.length) throw new Error("That couldn't be saved");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["client-report", clientId] }),
  });
}

// The Reports generated for a client (phase241), newest first, without what
// each one holds.
export interface SavedReportRow {
  id: string;
  scope: string;
  projectName: string;
  period: string;
  periodLabel: string;
  createdAt: string;
  createdBy: string | null;
}
export interface SavedReport extends SavedReportRow {
  snapshot: Snapshot;
  insights: string;
  recommendations: string;
}
const ROW = "id, scope, project_name, period, period_label, created_at, created_by_name";
const toRow = (d: Record<string, unknown>): SavedReportRow => ({
  id: d.id as string,
  scope: d.scope as string,
  projectName: d.project_name as string,
  period: d.period as string,
  periodLabel: d.period_label as string,
  createdAt: d.created_at as string,
  createdBy: d.created_by_name as string | null,
});

export function useSavedReports(clientId: string) {
  return useQuery({
    queryKey: ["saved-reports", clientId],
    queryFn: async () => {
      const s = createClient();
      const rows = await all((a, b) => s.from("client_reports").select(ROW).eq("client_id", clientId).order("created_at", { ascending: false }).order("id").range(a, b));
      return rows.map(toRow);
    },
  });
}

export function useSavedReport(clientId: string, id: string) {
  return useQuery({
    queryKey: ["saved-report", id],
    queryFn: async (): Promise<SavedReport | null> => {
      const { data, error } = await createClient()
        .from("client_reports")
        .select(`${ROW}, snapshot, insights, recommendations`)
        .eq("client_id", clientId)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data ? { ...toRow(data), snapshot: data.snapshot as Snapshot, insights: data.insights as string, recommendations: data.recommendations as string } : null;
    },
  });
}

// Its words, whichever is given; its figures are never changed.
export function useEditSavedReport(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (words: { insights: string } | { recommendations: string }) => {
      const { data, error } = await createClient().from("client_reports").update(words).eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("That couldn't be saved");
      return words;
    },
    onSuccess: (words) => qc.setQueryData<SavedReport | null>(["saved-report", id], (old) => (old ? { ...old, ...words } : old)),
  });
}

async function askFrank(body: Record<string, unknown>, key: "id" | "text"): Promise<string> {
  const res = await fetch("/api/ai/client-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data[key] !== "string") throw new Error(data.error ?? "Frank couldn't write that");
  return data[key];
}

// Generate Report: Frank writes it and it's kept, the id given back.
export function useGenerateReport(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, periodId, period }: { projectId: string | null; periodId: string; period: Period }) =>
      askFrank(
        {
          kind: "generate",
          clientId,
          projectId,
          period: periodId,
          since: period.since.toISOString(),
          until: period.until.toISOString(),
          prevSince: period.prevSince.toISOString(),
          tzOffset: new Date().getTimezoneOffset(),
        },
        "id",
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-reports", clientId] }),
  });
}

// Frank's draft on one post, which the page keeps on Save.
export function useDraftAnalysis() {
  return useMutation({ mutationFn: (postId: string) => askFrank({ kind: "post", postId, tzOffset: new Date().getTimezoneOffset() }, "text") });
}
