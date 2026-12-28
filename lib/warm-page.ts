"use client";

import type { QueryClient } from "@tanstack/react-query";
import type { MyAgency } from "@/hooks/use-my-agency";
import { clientFeedbackQuery, homePostsQuery, homeProjectsQuery, reviewSentAtQuery, postContentQuery } from "@/hooks/use-home";
import { putOffQuery, teammatesQuery } from "@/hooks/use-todo";
import { starredClientsQuery } from "@/hooks/use-starred-clients";
import { clientsQuery } from "@/hooks/use-clients";
import { clientDetailQuery } from "@/hooks/use-client";
import { projectsQuery, type ProjectListRow } from "@/hooks/use-projects";
import { projectFoldersQuery } from "@/hooks/use-project-folders";
import { projectCreativeStatsQuery } from "@/hooks/use-project-creative-stats";
import { agencyCreativeStatsQuery } from "@/hooks/use-agency-creative-stats";
import { clientListStatsQuery } from "@/hooks/use-client-list-stats";
import { projectQuery } from "@/hooks/use-project";
import { creativesQuery } from "@/hooks/use-creatives";
import { customColumnsQuery } from "@/hooks/use-custom-columns";
import { allStatusesQuery, hiddenStatusIdsQuery, projectStatusesQuery } from "@/hooks/use-stage-statuses";
import { projectRolePartsQuery } from "@/hooks/use-project-roles";
import { projectTypesQuery } from "@/hooks/use-project-types";
import { calendarViewsQuery } from "@/hooks/use-calendar-views";
import { pinnedViewQuery } from "@/hooks/use-pinned-view";
import { iCanApproveQuery } from "@/hooks/use-approval-rights";
import { copyVersionsByCreativeQuery } from "@/hooks/use-copy-versions-by-creative";
import { artworkByCreativeQuery } from "@/hooks/use-artwork-by-creative";
import { thumbnailsByCreativeQuery } from "@/hooks/use-thumbnails";
import { projectProductionVersionsQuery } from "@/hooks/use-production-versions";
import { assetLinksByCreativeQuery } from "@/hooks/use-asset-links";
import { projectDesignerNotesQuery } from "@/hooks/use-designer-notes";
import { latestFeedbackByCreativeQuery } from "@/hooks/use-latest-feedback-by-creative";
import { postLiveDatesQuery } from "@/hooks/use-post-live-date";
import { monthHealthQuery } from "@/hooks/use-month-health";
import { creativeQuery } from "@/hooks/use-creative";
import { creativeVersionsQuery } from "@/hooks/use-creative-versions";
import { copyVersionsQuery } from "@/hooks/use-copy-versions";

// What a page reads as it opens, fetched ahead of the click that opens it
// (WarmLinks), with the pages' own queries, so it's in place when the page
// is. Nothing already fresh is asked for again (the 30 seconds in
// app/providers.tsx), and a failure is no matter: the page asks itself.
export function warmPage(qc: QueryClient, path: string) {
  if (path === "/home") {
    void qc.prefetchQuery(homePostsQuery());
    void qc.prefetchQuery(reviewSentAtQuery());
    void qc.prefetchQuery(allStatusesQuery());
    void qc.prefetchQuery(postContentQuery());
    void qc.prefetchQuery(teammatesQuery());
    void qc.prefetchQuery(putOffQuery());
    void qc.prefetchQuery(clientFeedbackQuery());
    void qc.prefetchQuery(homeProjectsQuery());
    void qc.prefetchQuery(starredClientsQuery());
    void qc.prefetchQuery(clientsQuery());
    return;
  }
  if (path === "/dashboard") {
    void qc.prefetchQuery(clientsQuery());
    void qc.prefetchQuery(agencyCreativeStatsQuery());
    void qc.prefetchQuery(clientListStatsQuery());
    return;
  }
  const [, kind, id] = path.match(/^\/(clients|projects|creatives)\/([0-9a-f-]{36})$/) ?? [];
  if (kind === "clients") {
    void qc.prefetchQuery(clientDetailQuery(id));
    void qc.prefetchQuery(projectsQuery(id));
    void qc.prefetchQuery(projectFoldersQuery(id));
    void qc.prefetchQuery(projectCreativeStatsQuery(id));
  } else if (kind === "projects") {
    void warmProject(qc, id);
  } else if (kind === "creatives") {
    void qc.prefetchQuery(creativeQuery(id));
    void qc.prefetchQuery(creativeVersionsQuery(id));
    void qc.prefetchQuery(copyVersionsQuery(id));
  }
}

async function warmProject(qc: QueryClient, id: string) {
  // The team's own reads are only asked for by the team.
  const staff = qc.getQueriesData<MyAgency | null>({ queryKey: ["my-agency"] }).some(([, a]) => !!a && a.membership.client_id === null);
  // First, since the page can't show without them.
  const opening = Promise.all([
    qc.fetchQuery(projectQuery(id)).catch(() => null),
    qc.fetchQuery(creativesQuery(id)).catch(() => null),
  ]);
  void qc.prefetchQuery(customColumnsQuery(id));
  void qc.prefetchQuery(hiddenStatusIdsQuery());
  void qc.prefetchQuery(projectRolePartsQuery(id));
  void qc.prefetchQuery(projectTypesQuery());
  void qc.prefetchQuery(iCanApproveQuery(id));
  if (staff) {
    void qc.prefetchQuery(projectStatusesQuery(id));
    void qc.prefetchQuery(pinnedViewQuery(id));
    void qc.prefetchQuery(monthHealthQuery(new Date()));
  }
  // Its saved views decide the table's columns. Which of the two tables it
  // has is usually known already, from the list the link is on.
  const known = qc
    .getQueriesData<ProjectListRow[]>({ queryKey: ["projects"] })
    .flatMap(([, list]) => (Array.isArray(list) ? list : []))
    .find((p) => p.id === id)?.delivery;
  if (known) void qc.prefetchQuery(calendarViewsQuery(known, id));
  const [project, creatives] = await opening;
  if (!project || !creatives) return;
  void qc.prefetchQuery(calendarViewsQuery(project.delivery, id));
  // The table's cells: for the posts it opens on, in the same order.
  const ids = creatives.filter((c) => !c.archived_at).map((c) => c.id);
  if (!ids.length) return;
  void qc.prefetchQuery(copyVersionsByCreativeQuery(ids));
  void qc.prefetchQuery(artworkByCreativeQuery(ids));
  void qc.prefetchQuery(thumbnailsByCreativeQuery(ids));
  void qc.prefetchQuery(latestFeedbackByCreativeQuery(ids));
  if (!staff) return;
  void qc.prefetchQuery(latestFeedbackByCreativeQuery(ids, "team"));
  void qc.prefetchQuery(postLiveDatesQuery(ids));
  void qc.prefetchQuery(projectProductionVersionsQuery(id, ids, true));
  void qc.prefetchQuery(projectDesignerNotesQuery(id, ids, true));
  void qc.prefetchQuery(assetLinksByCreativeQuery(ids));
  void qc.prefetchQuery(assetLinksByCreativeQuery(ids, true, "thumbnail"));
}
