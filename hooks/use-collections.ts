"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useCurrentUser } from "./use-current-user";
import { tidyCollectionName, type Collection } from "@/lib/collections";
import { seesAllClients } from "@/lib/roles";
import { useMyAgency } from "./use-my-agency";
import { useMyMembership } from "./use-my-membership";

export interface ListedCollection extends Collection {
  created_by: string | null;
}

// A client's collections (phase262, decided directly, 2 Jan 2027), the
// latest used first: one list for all its projects and planners.
export function useCollections(clientId: string | null | undefined) {
  return useQuery({
    queryKey: ["collections", clientId],
    queryFn: async (): Promise<ListedCollection[]> => {
      const { data, error } = await createClient()
        .from("collections")
        .select("id, name, created_by")
        .eq("client_id", clientId!)
        .order("last_used_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });
}

// Owners and Admins rename any and delete any; whoever made one deletes it
// too. The database says the same.
export function useCollectionRights() {
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const { data: user } = useCurrentUser();
  const manages = !!me && me.client_id === null && seesAllClients(me.role);
  return { canRename: manages, canDelete: (c: ListedCollection) => manages || (!!user && c.created_by === user.id) };
}

// Every list of them: the client's, Project Settings' and those unused.
const refreshLists = (qc: QueryClient) =>
  Promise.all([["collections"], ["collections-overview"], ["collections-unused"]].map((queryKey) => qc.invalidateQueries({ queryKey })));

// Its name is on every post it's on, in every project.
const refreshPosts = (qc: QueryClient) =>
  Promise.all([qc.invalidateQueries({ queryKey: ["creatives"] }), qc.invalidateQueries({ queryKey: ["creative"] })]);

export function useAddCollection(clientId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<Collection> => {
      const supabase = createClient();
      const tidy = tidyCollectionName(name);
      const { data, error } = await supabase.from("collections").insert({ client_id: clientId!, name: tidy }).select("id, name").single();
      // Just added by someone else: theirs is used.
      if (error?.code === "23505") {
        const { data: theirs, error: readError } = await supabase.from("collections").select("id, name").eq("client_id", clientId!);
        if (readError) throw readError;
        const same = theirs.find((c) => c.name.toLowerCase() === tidy.toLowerCase());
        if (same) return same;
      }
      if (error) throw error;
      return data;
    },
    onSuccess: () => refreshLists(queryClient),
  });
}

export function useRenameCollection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: Collection) => {
      const { data, error } = await createClient().from("collections").update({ name: tidyCollectionName(name) }).eq("id", id).select("id");
      if (error?.code === "23505") throw new Error("There's already a collection with that name.");
      if (error) throw error;
      if (!data?.length) throw new Error("Only Owners and Admins can rename a collection.");
    },
    onSuccess: () => Promise.all([refreshLists(queryClient), refreshPosts(queryClient)]),
  });
}

// Off every post it's on; the posts stay.
export function useDeleteCollection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await createClient().from("collections").delete().eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only Owners, Admins and whoever made a collection can delete it.");
    },
    onSuccess: () => Promise.all([refreshLists(queryClient), refreshPosts(queryClient)]),
  });
}

// With when each was made and last used, and its posts across the client's
// projects, for Project Settings and the window asking before a delete.
export interface CollectionRow extends Collection {
  created_at: string;
  created_by_name: string | null;
  posts: number;
  // None until it's been on a post.
  last_used_at: string | null;
  can_rename: boolean;
  can_delete: boolean;
}
export function useCollectionsOverview(clientId: string | null | undefined) {
  return useQuery({
    queryKey: ["collections-overview", clientId],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("collections_overview", { p_client_id: clientId! });
      if (error) throw error;
      return data as CollectionRow[];
    },
    enabled: !!clientId,
    staleTime: 0,
  });
}

// Those this person could delete that nobody's used for over a month
// (direct instruction, 2 Jan 2027), on any client.
export interface UnusedCollection extends Collection {
  client_id: string;
  client_name: string;
  posts: number;
  last_used_at: string | null; // none if it's never been on a post
}
export function useUnusedCollections(enabled: boolean) {
  return useQuery({
    queryKey: ["collections-unused"],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("unused_collections");
      if (error) throw error;
      return data as UnusedCollection[];
    },
    enabled,
    staleTime: Infinity,
  });
}

// Asked about again in a month.
export function useKeepCollections() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data, error } = await createClient().rpc("keep_collections", { p_ids: ids });
      if (error) throw error;
      if (data !== ids.length) throw new Error("You don't have permission to keep some of these.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["collections-unused"] }),
  });
}

// A post's collection, or several posts' at once, or none.
export function useSetCollection(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ creativeIds, collectionId }: { creativeIds: string[]; collectionId: string | null }) => {
      const { data, error } = await createClient().from("creatives").update({ collection_id: collectionId }).in("id", creativeIds).select("id");
      if (error) throw error;
      if (data?.length !== creativeIds.length) throw new Error("You don't have permission to change some of these posts.");
    },
    // Some may have gone through even if not all did.
    onSettled: (_d, _e, { creativeIds }) =>
      Promise.all([
        refreshLists(queryClient),
        queryClient.invalidateQueries({ queryKey: ["creatives", projectId] }),
        ...creativeIds.map((id) => queryClient.invalidateQueries({ queryKey: ["creative", id] })),
      ]),
  });
}
