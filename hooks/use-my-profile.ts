"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchMyProfile, PROFILE_COLUMNS } from "@/lib/page-data";
import { useCurrentUser } from "./use-current-user";
import type { Appearance } from "@/lib/appearance";
import type { DisplaySize } from "@/lib/display-size";
import { uploadAvatar } from "@/lib/upload-avatar";

export interface MyProfile {
  id: string;
  email: string;
  name: string;
  first_name: string | null;
  last_name: string | null;
  designation: string | null;
  bio: string | null;
  avatar_asset_id: string | null;
  // Read here for useReleasesSeen and useMyTips too: one read of the
  // person's own row per page, not three.
  releases_seen: string | null;
  tips_every_hours: number | null;
  tips_seen: string[] | null;
  tips_last_at: string | null;
  // When Frank Tour was shown to them (phase144); null, not yet.
  tour_seen_at: string | null;
  // Their role type (phase205); null until picked.
  team_role: string | null;
  // How large Frank is for them (phase260).
  display_size: string;
  // Light or dark (phase261).
  appearance: string;
}


export function myProfileQuery(userId: string | undefined) {
  return {
    queryKey: ["my-profile", userId],
    queryFn: () => fetchMyProfile(createClient(), userId!),
    staleTime: 5 * 60_000,
  };
}

export function useMyProfile() {
  const { data: user } = useCurrentUser();
  return useQuery({ ...myProfileQuery(user?.id), enabled: !!user?.id });
}

// Names and designation come back title-cased by the database trigger
// (users_normalise_profile), whatever was sent.
async function invalidateProfileViews(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["my-profile"] }),
    queryClient.invalidateQueries({ queryKey: ["team-members"] }),
    queryClient.invalidateQueries({ queryKey: ["comments"] }),
    // A role type shows on projects (phase205).
    queryClient.invalidateQueries({ queryKey: ["project-roles"] }),
  ]);
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  return useMutation({
    mutationFn: async (input: {
      first_name: string;
      last_name: string;
      designation: string;
      bio: string;
      // The team's (phase205); left as it is when not given.
      team_role?: string;
    }) => {
      const supabase = createClient();
      const { team_role, ...rest } = input;
      const { data, error } = await supabase
        .from("users")
        .update(team_role ? { ...rest, team_role } : rest)
        .eq("id", user!.id)
        .select(PROFILE_COLUMNS);
      if (error) throw error;
      if (!data?.length) throw new Error("Couldn't save your profile");
      return data[0] as MyProfile;
    },
    onSuccess: () => invalidateProfileViews(queryClient),
  });
}

// Your role type alone (phase205), from the one-time prompt.
export function useSetTeamRole() {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  return useMutation({
    mutationFn: async (teamRole: string) => {
      const { data, error } = await createClient().from("users").update({ team_role: teamRole }).eq("id", user!.id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Couldn't save your role type");
    },
    onSuccess: () => invalidateProfileViews(queryClient),
  });
}

// How large Frank is for you (phase260), and light or dark (phase261). Takes
// effect at once, and goes back if it couldn't be saved.
export function useSetPreference() {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const key = ["my-profile", user?.id];
  return useMutation({
    mutationFn: async (change: { display_size: DisplaySize } | { appearance: Appearance }) => {
      const { data, error } = await createClient().from("users").update(change).eq("id", user!.id).select("id");
      if (error) throw error;
      // A blocked update reports no error, only no rows.
      if (!data?.length) throw new Error("Couldn't save your preference");
    },
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<MyProfile>(key);
      if (before) queryClient.setQueryData<MyProfile>(key, { ...before, ...change });
      return before;
    },
    onError: (_error, _change, before) => {
      if (before) queryClient.setQueryData(key, before);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["my-profile"] }),
  });
}

export function useChangeAvatar(agencyId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadAvatar(agencyId!, file),
    onSuccess: () => invalidateProfileViews(queryClient),
  });
}

export function useRemoveAvatar() {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  return useMutation({
    mutationFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("users")
        .update({ avatar_asset_id: null })
        .eq("id", user!.id)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Couldn't remove your photo");
    },
    onSuccess: () => invalidateProfileViews(queryClient),
  });
}

// The signed-in person's first name, for addressing them ("Raj, …"):
// first_name, else the first word of their name, else null.
export function useMyFirstName(): string | null {
  const { data: profile } = useMyProfile();
  const first = profile?.first_name?.trim() || profile?.name?.trim().split(/\s+/)[0] || null;
  // An un-set-up account's name can be its email address — never "raj@…,".
  return first && !first.includes("@") ? first : null;
}
