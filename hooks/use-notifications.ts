"use client";

import type { CreativeListRow } from "@/hooks/use-creatives";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { viaText } from "@/lib/comment-for-client";

// One of the signed-in person's notifications: an Approved post with no
// live date whose artwork is waiting on an Owner's or Admin's decision
// (phase60), the client commenting on or approving a post (phase80), or
// someone @mentioning them in a project's Discussion (phase84) or a post's
// comments (phase138), or an Owner's announcement (phase218).
export interface NotificationRow {
  id: string;
  kind:
    | "artwork_removal"
    | "client_comment"
    | "client_approval"
    | "discussion_mention"
    | "live_unapproved"
    | "comment_mention"
    // An Owner's announcement to the workspace (phase218).
    | "announcement";
  // For an announcement: its title, message, who sent it and to whom.
  announcement: { id: string; title: string; body: string; who: string; from: string | null; audience: "team" | "everyone"; created_at: string } | null;
  // For a comment, or a mention in one: who, their photo if they have one
  // (none when logged for the client), and what they said.
  comment: { id: string; body: string; who: string | null; from: string | null; via: string | null; photo: string | null } | null;
  // For a mention: who, what they wrote, and the project.
  mention: { who: string; from: string | null; body: string; project: { id: string; name: string; client: string | null; clientId: string | null; clientLogo: string | null } } | null;
  created_at: string;
  read_at: string | null;
  creative: {
    id: string;
    name: string;
    format: string;
    due_on: string | null;
    publish_on: string | null;
    approved_at: string | null;
    approved_by_name: string | null;
    // For its preview on hover, as the table's.
    formats: CreativeListRow["formats"];
    sizes: CreativeListRow["sizes"];
    artwork_removed_at: CreativeListRow["artwork_removed_at"];
    published_at: CreativeListRow["published_at"];
    approved_by_email: string | null;
    project: { id: string; name: string; client: { id: string; name: string; logo_asset_id: string | null } | null } | null;
  } | null;
  // For a client's approval: their own photo, if they have one.
  approver_photo: string | null;
}

// RLS shows each person only their own.
export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: async (): Promise<NotificationRow[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("notifications")
        .select(
          "id, kind, comment_id, discussion_id, announcement_id, created_at, read_at, creative:creatives(id, name, format, formats, sizes, artwork_removed_at, published_at, due_on, publish_on, approved_at, approved_by_name, approved_by_email, project:projects(id, name, client:clients(id, name, logo_asset_id)))",
        )
        // Only those meant for the bell (a client may want email only).
        .eq("in_app", true)
        .order("created_at", { ascending: false })
        // Enough for the bell's counts to mean something (direct
        // instruction: All, Unread, Read); read ones are purged on the
        // workspace's schedule (phase90).
        .limit(200);
      if (error) throw error;
      // The agency's team, people since taken off included, by the agency's
      // name: whoever isn't on it is the client's (RLS keeps this to the
      // workspace open). Started now, waited for where it's needed.
      const team = new Map<string, string>();
      const readTeam = async () => {
        if (!data.some((n) => n.comment_id || n.discussion_id || n.announcement_id)) return;
        const { data: members, error: teamError } = await supabase.from("memberships").select("user_id, agencies(name)").is("client_id", null);
        // Not known who's the team's: better no list than the wrong side.
        if (teamError) throw teamError;
        for (const m of members ?? []) {
          const agency = (m.agencies as unknown as { name: string } | null)?.name;
          if (agency) team.set(m.user_id as string, agency);
        }
      };
      const teamRead = readTeam();
      // The comments, and their authors' names, read plainly rather than
      // embedded (a guest's comment has no author; see use-comments.ts).
      const commentIds = data.map((n) => n.comment_id as string | null).filter((id): id is string => !!id);
      const comments = new Map<string, NonNullable<NotificationRow["comment"]>>();
      const readComments = async () => {
        if (!commentIds.length) return;
        const { data: rows } = await supabase.from("comments").select("id, body, guest_name, author_id, for_client, client_source").in("id", commentIds);
        const authorIds = [...new Set((rows ?? []).map((r) => r.author_id as string | null).filter((id): id is string => !!id))];
        const names = new Map<string, string>();
        const photos = new Map<string, string | null>();
        if (authorIds.length) {
          const { data: users } = await supabase.from("users").select("id, name, avatar_asset_id").in("id", authorIds);
          for (const u of users ?? []) {
            names.set(u.id as string, u.name as string);
            photos.set(u.id as string, u.avatar_asset_id as string | null);
          }
        }
        await teamRead;
        for (const r of rows ?? []) {
          comments.set(r.id as string, {
            id: r.id as string,
            body: r.body as string,
            photo: r.for_client ? null : (photos.get(r.author_id as string) ?? null),
            // Logged for the client (phase149): the client's, via its author.
            via: r.for_client ? viaText(names.get(r.author_id as string) ?? "the team", r.client_source as string | null) : null,
            who: (r.guest_name as string | null) ?? names.get(r.author_id as string) ?? null,
            // The agency for its own team, else the client (filled in below).
            from: r.for_client ? null : (team.get(r.author_id as string) ?? null),
          });
        }
      };
      // Whoever approved for the client is kept by name and email, not id.
      const approverOf = (n: (typeof data)[number]) =>
        n.kind === "client_approval" ? ((n.creative as unknown as NotificationRow["creative"])?.approved_by_email?.toLowerCase() ?? null) : null;
      const approverPhotos = new Map<string, string | null>();
      const readApprovers = async () => {
        const emails = [...new Set(data.map(approverOf).filter((e): e is string => !!e))];
        if (!emails.length) return;
        const { data: users } = await supabase.from("users").select("email, avatar_asset_id").in("email", emails);
        for (const u of users ?? []) approverPhotos.set((u.email as string).toLowerCase(), u.avatar_asset_id as string | null);
      };
      // Mentions: the message, its author and its project.
      const mentionIds = data.map((n) => n.discussion_id as string | null).filter((id): id is string => !!id);
      const mentions = new Map<string, NonNullable<NotificationRow["mention"]>>();
      const readMentions = async () => {
        if (!mentionIds.length) return;
        const { data: msgs } = await supabase
          .from("project_discussion")
          .select("id, body, author_id, project:projects(id, name, client:clients(id, name, logo_asset_id))")
          .in("id", mentionIds);
        const authorIds = [...new Set((msgs ?? []).map((m) => m.author_id as string))];
        const names = new Map<string, string>();
        if (authorIds.length) {
          const { data: users } = await supabase.from("users").select("id, name").in("id", authorIds);
          for (const u of users ?? []) names.set(u.id as string, u.name as string);
        }
        await teamRead;
        for (const m of msgs ?? []) {
          const project = m.project as unknown as { id: string; name: string; client: { id: string; name: string; logo_asset_id: string | null } | null } | null;
          if (!project) continue;
          mentions.set(m.id as string, {
            who: names.get(m.author_id as string) ?? "Someone",
            from: team.get(m.author_id as string) ?? project.client?.name ?? null,
            body: m.body as string,
            project: { id: project.id, name: project.name, client: project.client?.name ?? null, clientId: project.client?.id ?? null, clientLogo: project.client?.logo_asset_id ?? null },
          });
        }
      };
      // Announcements (phase218): their words and who sent them.
      const announcementIds = data.map((n) => n.announcement_id as string | null).filter((id): id is string => !!id);
      const announcements = new Map<string, NonNullable<NotificationRow["announcement"]>>();
      const readAnnouncements = async () => {
        if (!announcementIds.length) return;
        const { data: rows } = await supabase.from("announcements").select("id, title, body, audience, created_by, created_at").in("id", announcementIds);
        const senderIds = [...new Set((rows ?? []).map((r) => r.created_by as string | null).filter((id): id is string => !!id))];
        const names = new Map<string, string>();
        if (senderIds.length) {
          const { data: users } = await supabase.from("users").select("id, name").in("id", senderIds);
          for (const u of users ?? []) names.set(u.id as string, u.name as string);
        }
        await teamRead;
        for (const r of rows ?? []) {
          announcements.set(r.id as string, {
            id: r.id as string,
            title: r.title as string,
            body: r.body as string,
            who: names.get(r.created_by as string) ?? "An Owner",
            from: team.get(r.created_by as string) ?? null,
            audience: r.audience as "team" | "everyone",
            created_at: r.created_at as string,
          });
        }
      };
      const withClient = (c: NotificationRow["comment"], creative: NotificationRow["creative"]) =>
        c && { ...c, from: c.from ?? creative?.project?.client?.name ?? null };
      // Independent: read together, not one after the other.
      await Promise.all([teamRead, readComments(), readApprovers(), readMentions(), readAnnouncements()]);
      return data.map((n) => ({
        ...n,
        approver_photo: approverPhotos.get(approverOf(n) ?? "") ?? null,
        comment: n.comment_id ? withClient(comments.get(n.comment_id as string) ?? null, n.creative as unknown as NotificationRow["creative"]) : null,
        mention: n.discussion_id ? (mentions.get(n.discussion_id as string) ?? null) : null,
        announcement: n.announcement_id ? (announcements.get(n.announcement_id as string) ?? null) : null,
      })) as unknown as NotificationRow[];
    },
    enabled,
    // A client's comments arrive any time (phase80): looked for every minute.
    refetchInterval: 60_000,
  });
}

// Marks some (or, with no ids, all) of my unread ones as read.
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids?: string[]) => {
      const supabase = createClient();
      let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
      if (ids) q = q.in("id", ids);
      const { error } = await q;
      if (error) throw error;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

// Deletes some of my read notifications (phase91: my own, read ones only,
// which RLS holds to as well). A blocked delete comes back short, which is
// said rather than taken as done.
export function useDeleteNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("notifications")
        .delete()
        .in("id", ids)
        .not("read_at", "is", null)
        .select("id");
      if (error) throw error;
      if ((data?.length ?? 0) < ids.length) throw new Error("Some couldn't be deleted. Only read notifications can be.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

async function afterDecision(queryClient: ReturnType<typeof useQueryClient>, creativeId: string) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    queryClient.invalidateQueries({ queryKey: ["creative", creativeId] }),
    queryClient.invalidateQueries({ queryKey: ["creative-versions", creativeId] }),
    queryClient.invalidateQueries({ queryKey: ["creatives"] }),
  ]);
}

// Removing a post's artwork now (Owners and Admins): the route frees the
// files once the database has let go of them.
export function useRemoveArtworkNow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (creativeId: string) => {
      const res = await fetch("/api/creatives/remove-artwork", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creativeId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error === "not permitted" ? "Only Owners and Admins can remove artwork" : (data.error ?? "Couldn't remove the artwork"));
    },
    onSettled: (_d, _e, creativeId) => afterDecision(queryClient, creativeId),
  });
}

// Keeping it for good: not asked about again.
export function useKeepArtwork() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (creativeId: string) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("keep_creative_artwork", { p_creative_id: creativeId });
      if (error) throw new Error(error.message === "not permitted" ? "Only Owners and Admins can decide this" : error.message);
    },
    onSettled: (_d, _e, creativeId) => afterDecision(queryClient, creativeId),
  });
}
