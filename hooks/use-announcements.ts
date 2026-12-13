"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";

// Announcements to the workspace (phase218, decided directly 13 Dec 2026):
// sent by an Owner from Settings → General → Announcements, to the team or
// to everyone, each recipient getting a pop-up and a bell notification.
export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  audience: "team" | "everyone";
  created_at: string;
  who: string;
}

// The workspace's announcements, newest first (RLS: a client's people see
// only those to everyone).
export function useAnnouncements(agencyId: string | undefined) {
  return useQuery({
    queryKey: ["announcements", agencyId],
    enabled: !!agencyId,
    queryFn: async (): Promise<AnnouncementRow[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, audience, created_by, created_at")
        .eq("agency_id", agencyId!)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      const ids = [...new Set((data ?? []).map((a) => a.created_by as string | null).filter((id): id is string => !!id))];
      const names = new Map<string, string>();
      if (ids.length) {
        const { data: users } = await supabase.from("users").select("id, name").in("id", ids);
        for (const u of users ?? []) names.set(u.id as string, u.name as string);
      }
      return (data ?? []).map((a) => ({
        id: a.id as string,
        title: a.title as string,
        body: a.body as string,
        audience: a.audience as AnnouncementRow["audience"],
        created_at: a.created_at as string,
        who: names.get(a.created_by as string) ?? "An Owner",
      }));
    },
  });
}

// Send one, as the signed-in Owner. The database makes each recipient's
// notification; anyone who isn't an Owner is refused there, not just here.
export function useSendAnnouncement(agencyId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; body: string; audience: "team" | "everyone" }) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await signedInUser(supabase);
      if (!user || !agencyId) throw new Error("Sign in to send an announcement");
      const { data, error } = await supabase
        .from("announcements")
        .insert({ agency_id: agencyId, title: input.title.trim(), body: input.body.trim(), audience: input.audience, created_by: user.id })
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only Owners can send an announcement");
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["announcements", agencyId], refetchType: "all" });
    },
  });
}
