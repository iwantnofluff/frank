import { QueryClient, dehydrate, type DehydratedState, type QueryKey } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  fetchAgencyCreativeStats,
  fetchAgencySettings,
  fetchClient,
  fetchClientListStats,
  fetchClients,
  fetchClientUsers,
  fetchCreatives,
  fetchCustomColumns,
  fetchHiddenStatuses,
  fetchAllStatuses,
  fetchPutOff,
  fetchTeammates,
  fetchClientFeedback,
  fetchHomePosts,
  fetchPostContent,
  fetchHomeProjects,
  fetchMyAgency,
  fetchMyProfile,
  fetchProject,
  fetchProjectFolders,
  fetchProjects,
  fetchReviewSentAt,
} from "@/lib/page-data";

// What a page loaded afresh opens with, read on the server while the page
// is made and sent with it (direct instruction, 26 Dec 2026: pages almost
// instant). The database is beside the server and an ocean away from most
// readers, so what the browser would ask for in two or three trips is here
// in none. The keys are the hooks' own. Anything that fails is left out,
// and the browser reads it itself.
export async function pageSeed(supabase: SupabaseClient, userId: string, path: string | null): Promise<DehydratedState> {
  const client = new QueryClient();
  // Only for the pages that wait to start (useStarted); any other would
  // start in the browser with more than the server drew it with.
  if (!path || !/^\/(home|dashboard|clients\/[0-9a-f-]{36}|projects\/[0-9a-f-]{36}(\/report)?)$/.test(path)) return dehydrate(client);
  const put = async <T>(queryKey: QueryKey, read: Promise<T>): Promise<T | undefined> => {
    try {
      const data = await read;
      client.setQueryData(queryKey, data);
      return data;
    } catch {
      return undefined;
    }
  };
  const reads: Promise<unknown>[] = [
    put(["my-agency", userId], fetchMyAgency(supabase, userId)).then((agency) =>
      Promise.all([
        agency && put(["agency-settings", agency.agencyId], fetchAgencySettings(supabase, agency.agencyId)),
        // The team's only: everyone each client has.
        agency && !agency.membership.client_id && path === "/dashboard" && put(["client-users"], fetchClientUsers(supabase)),
      ]),
    ),
    put(["my-profile", userId], fetchMyProfile(supabase, userId)),
    put(["clients"], fetchClients(supabase)),
  ];
  const [, kind, id] = path.match(/^\/(clients|projects)\/([0-9a-f-]{36})(?:\/|$)/) ?? [];
  if (path === "/home") {
    reads.push(
      put(["home-posts"], fetchHomePosts(supabase)),
      put(["review-sent-at"], fetchReviewSentAt(supabase)),
      put(["stage-statuses", "all"], fetchAllStatuses(supabase)),
      put(["home-post-content"], fetchPostContent(supabase)),
      put(["home-client-feedback"], fetchClientFeedback(supabase)),
      put(["teammates"], fetchTeammates(supabase)),
      put(["todo-put-off"], fetchPutOff(supabase)),
      put(["home-projects"], fetchHomeProjects(supabase)),
    );
  } else if (path === "/dashboard") {
    reads.push(put(["agency-creative-stats"], fetchAgencyCreativeStats(supabase)), put(["client-list-stats"], fetchClientListStats(supabase)));
  } else if (kind === "clients") {
    reads.push(
      put(["client", id], fetchClient(supabase, id)),
      put(["projects", id], fetchProjects(supabase, id)),
      put(["project-folders", id], fetchProjectFolders(supabase, id)),
    );
  } else if (kind === "projects") {
    reads.push(put(["project", id], fetchProject(supabase, id)).then((p) => p && put(["client", p.client_id], fetchClient(supabase, p.client_id))));
    if (path === `/projects/${id}`) {
      reads.push(
        put(["creatives", id], fetchCreatives(supabase, id)),
        put(["custom-columns", id], fetchCustomColumns(supabase, id)),
        put(["hidden-statuses"], fetchHiddenStatuses(supabase)),
      );
    }
  }
  await Promise.all(reads);
  return dehydrate(client);
}
