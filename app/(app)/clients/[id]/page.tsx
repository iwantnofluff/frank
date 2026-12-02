"use client";

import { use, useMemo, useState } from "react";
import { SampleBanner } from "@/components/clients/SampleBanner";
import Link from "next/link";
import { useClientDetail } from "@/hooks/use-client";
import { useProjects, type ProjectListRow } from "@/hooks/use-projects";
import { useProjectCreativeStats } from "@/hooks/use-project-creative-stats";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useClientPeople, type ClientPerson } from "@/hooks/use-project-access";
import { seesAllClients } from "@/lib/roles";
import { useProjectFolders, type ProjectFolderRow } from "@/hooks/use-project-folders";
import { useDeleteProjectFolder } from "@/hooks/use-delete-project-folder";
import { KBadge } from "@/components/project/KBadge";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import { BrandReminder } from "@/components/clients/BrandReminder";
import { useProjectSortStore, type ProjectSort } from "@/store/project-sort-store";
import { STAGE } from "@/lib/stage-labels";
import { lazyWindow } from "@/components/ui/lazyWindow";
import { useWarmUp } from "@/components/ui/useWarmUp";

// Opened on a click: loaded then, not with the page (warmed once it settles).
const NewProjectModal = lazyWindow(() => import("@/components/project/NewProjectModal").then((m) => m.NewProjectModal));
const FolderModal = lazyWindow(() => import("@/components/project/FolderModal").then((m) => m.FolderModal));
const WINDOWS = [NewProjectModal.preload, FolderModal.preload];

// How a client's projects can be ordered (direct instruction, in place of
// searching them).
const PROJECT_SORTS: { id: ProjectSort; label: string }[] = [
  { id: "latest", label: "Latest activity" },
  { id: "name", label: "A–Z" },
  { id: "added", label: "Recently added" },
  { id: "deadline", label: "Deadline" },
];

type ArchiveFilter = "active" | "archived";

// Explicit per-page override of .crow's own default template (same
// pattern Settings > Team already uses). The last two tracks (date, then
// the actions menu) are kept the same width as the dashboard's own
// CLIENT_ROW_COLUMNS so the "..." button lands in an identically-sized,
// identically-positioned slot regardless of which page it's on — true
// regardless of how many columns sit in between, since the leading `1fr`
// track absorbs any difference.
// In Production (phase102) sits between Concept and Internal Review.
// Status (128px) matches the dashboard's own Status column width.
const PROJECT_ROW_COLUMNS = "1fr 74px 96px 96px 90px 128px 92px";
// With the Client Users column (direct instruction, 2 Dec 2026), for the
// Owners and Admins who can see who's on each project.
const PROJECT_ROW_COLUMNS_WITH_USERS = "1fr 170px 74px 96px 96px 90px 128px 92px";

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function ClientWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  useWarmUp(WINDOWS);
  const { id } = use(params);
  const {
    data: client,
    isLoading: clientLoading,
    isError: clientError,
  } = useClientDetail(id);
  const {
    data: projects,
    isLoading: projectsLoading,
    isError: projectsError,
    error: projectsErrorObj,
  } = useProjects(id);
  const { data: projectStats, isPending: statsPending } =
    useProjectCreativeStats(id);
  const { isStaff, isPending: isStaffPending } = useIsStaff();
  // A client's own people get the client wording (it used to follow the
  // "Preview as" switch, now gone).
  const asClient = !isStaff && !isStaffPending;
  // Who from the client is on each project. Only Owners and Admins can read
  // everyone's access (project_access_select), so only they get the column.
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const isAdmin = !!me && !me.client_id && seesAllClients(me.role);
  const { data: people } = useClientPeople(id, isAdmin);
  const clientUsersOn = (projectId: string): ClientPerson[] =>
    (people ?? []).filter((m) => m.kind === "client" && m.projectIds.includes(projectId));
  const rowColumns = isAdmin ? PROJECT_ROW_COLUMNS_WITH_USERS : PROJECT_ROW_COLUMNS;
  const { data: folders } = useProjectFolders(id);
  const deleteFolder = useDeleteProjectFolder();

  // Remembered in this browser, as a convenience.
  const { sort, setSort: chooseSort } = useProjectSortStore();
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>("active");
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [folderModal, setFolderModal] = useState<
    { mode: "create" } | { mode: "rename"; folder: ProjectFolderRow } | null
  >(null);
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set());
  function toggleFolderCollapsed(folderId: string) {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  }

  // Fails closed like every other isStaff gate in this app: hidden while
  // still resolving, not shown by default.
  const confirmedStaff = isStaff && !isStaffPending;
  const isLoading = clientLoading || projectsLoading;

  // useProjects now returns archived projects too (so they can be seen and
  // unarchived at all) — every stat/heuristic below that means "the
  // client's real, active work" reads this instead of the raw list.
  const activeProjects = useMemo(
    () => (projects ?? []).filter((p) => !p.archived_at),
    [projects],
  );
  // Each chip counts its whole tab, not the current search — per direct
  // instruction the count moved here from beside the title.
  const archivedCount = (projects?.length ?? 0) - activeProjects.length;

  const filtered = useMemo(() => {
    if (!projects) return [];
    const list = projects.filter((p) => (archiveFilter === "active" ? !p.archived_at : !!p.archived_at));
    // The order picked (direct instruction). Latest: the newest post or
    // approval in it, else when it was made. Deadline, no deadline last:
    // the prototype's own default order.
    const latest = (p: ProjectListRow) => projectStats?.[p.id]?.latestActivityAt ?? p.created_at;
    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "added") return b.created_at.localeCompare(a.created_at);
      if (sort === "latest") return latest(b).localeCompare(latest(a));
      if (!a.due_on && !b.due_on) return 0;
      if (!a.due_on) return 1;
      if (!b.due_on) return -1;
      return a.due_on.localeCompare(b.due_on);
    });
  }, [projects, projectStats, sort, archiveFilter]);

  // Unfiled projects show in the flat list above the folders, per direct
  // instruction — folders are an organisational layer on top of the same
  // filtered/sorted list, not a separate one.
  const unfiled = useMemo(() => filtered.filter((p) => !p.folder_id), [filtered]);
  // Folders stay visible even once they're empty (a project moved out of
  // the last one leaves it for the user to delete) — so on the Active tab,
  // with no search, the table shows whenever there's a folder, not only
  // when there's a project row.
  const showTable =
    filtered.length > 0 || (archiveFilter === "active" && (folders?.length ?? 0) > 0);

  // Names, with anyone not yet signed up marked on hover.
  function renderClientUsers(projectId: string) {
    const on = clientUsersOn(projectId);
    return (
      <div
        className="cusers ago"
        title={on.length ? on.map((m) => (m.accepted ? m.name : `${m.name} (invited)`)).join("\n") : undefined}
      >
        {!people ? "…" : on.length ? on.map((m) => m.name).join(", ") : "—"}
      </div>
    );
  }

  function renderProjectRow(p: ProjectListRow) {
    const s = projectStats?.[p.id];
    return (
      <Link
        href={`/projects/${p.id}`}
        className="crow"
        style={{ gridTemplateColumns: rowColumns }}
        key={p.id}
      >
        <div className="cname">
          {/* Just its name, no picture (direct instruction). */}
          <div className="t">
            <b>{p.name}</b>
            <span className="sub">
              <KBadge delivery={p.delivery} />
              <span>{p.type || "—"}</span>
            </span>
          </div>
        </div>
        {isAdmin && renderClientUsers(p.id)}
        {[STAGE.concept, STAGE.production, STAGE.internal, STAGE.review].map((stage) => (
          <div key={stage} className="stagecount ago">
            {statsPending ? "…" : (s?.byStage[stage - 1] ?? 0)}
          </div>
        ))}
        <div className="ago">
          <span className={`tag ${p.archived_at ? "grey" : "blue"}`}>
            <span className="dot" />
            {p.archived_at ? "Archived" : "Active"}
          </span>
        </div>
        <div className="ago">{formatDate(s?.latestApprovedAt ?? null)}</div>
      </Link>
    );
  }

  if (clientError) {
    return (
      <div className="pad">
        <div className="empty">
          <b>Couldn&rsquo;t load this client</b>
          <span>It may have been archived, or you may not have access.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="pad">
      <SampleBanner clientId={client?.is_sample ? client.id : null} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <h1 className="h1">
            {client?.name ?? "Client"}
            {client?.is_sample && <span className="tag amber sample-tag">Sample</span>}
          </h1>
          <p className="sub">
            {client?.description
              ? client.description
              : asClient
                ? "Pick a project to see what is scheduled."
                : "Pick a project to open its calendar."}
          </p>
        </div>
        {/* The client's Settings, top right as a project's are (direct
            instruction), no longer on the rail. A client's own people get
            theirs too: their Knowledge. */}
        {!isStaffPending && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Link
              href={`/clients/${id}/settings`}
              className="pjlink line"
              aria-label={client?.name ? `${client.name} Settings` : "Client Settings"}
              title="Settings"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-3-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H2.5a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-3l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V2.5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 3 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            </Link>
          </div>
        )}
      </div>

      {/* The brand at a glance, before the work (direct instruction); the
          stage counts that sat above it went for it (direct instruction),
          each project's own row still counts its posts by stage. */}
      <BrandReminder clientId={id} canEdit={isStaff && !isStaffPending} />

      <div className="secthead">
        <h2>All Projects</h2>
        <div className="filters">
          <button
            className="chip"
            aria-pressed={archiveFilter === "active"}
            onClick={() => setArchiveFilter("active")}
            type="button"
          >
            Active ({activeProjects.length})
          </button>
          <button
            className="chip"
            aria-pressed={archiveFilter === "archived"}
            onClick={() => setArchiveFilter("archived")}
            type="button"
          >
            Archived ({archivedCount})
          </button>
          {/* In place of searching (direct instruction): the order. */}
          <select
            className="sortsel"
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => chooseSort(e.target.value as ProjectSort)}
          >
            {PROJECT_SORTS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          {confirmedStaff && <span className="toolsep" />}
          {confirmedStaff && (
            <button
              className="btn sm"
              type="button"
              onClick={() => setFolderModal({ mode: "create" })}
            >
              Add Folder
            </button>
          )}
          {confirmedStaff && (
            <button
              className="btn sm"
              type="button"
              data-tour="new-project"
              onClick={() => setNewProjectOpen(true)}
            >
              New Project
            </button>
          )}
        </div>
      </div>


      {projectsError && (
        <div className="empty">
          <b>Couldn&rsquo;t load projects</b>
          <span>
            {projectsErrorObj instanceof Error
              ? projectsErrorObj.message
              : "Unknown error"}
          </span>
        </div>
      )}

      {!projectsError && !isLoading && !showTable && (
        <div className="empty">
          <b>
            {archiveFilter === "archived"
                ? "No archived projects"
                : activeProjects.length
                  ? "Nothing here yet"
                  : "No projects yet"}
          </b>
          <span>
            {archiveFilter === "archived"
                ? "Nothing has been archived yet."
                : activeProjects.length
                  ? "Try a different filter."
                  : asClient
                    ? "Your team is setting things up. You will get an email when there is something to review."
                    : `Create the first project for ${client?.name ?? "this client"} to start scheduling or briefing work.`}
          </span>
          {confirmedStaff && archiveFilter === "active" && !activeProjects.length && (
            <div style={{ marginTop: 14 }}>
              <button
                className="btn primary"
                type="button"
                onClick={() => setNewProjectOpen(true)}
              >
                New Project
              </button>
            </div>
          )}
        </div>
      )}

      {!projectsError && showTable && (
        <div className="clients">
          <div className="crow head" style={{ gridTemplateColumns: rowColumns }}>
            <div>Project</div>
            {isAdmin && <div className="cusers ago">Client Users</div>}
            <div className="ago">Concept</div>
            <div className="ago">In Production</div>
            <div className="ago">Internal Review</div>
            <div className="ago">Client Review</div>
            <div className="ago">Status</div>
            <div className="ago">Latest Approved</div>
          </div>
          {unfiled.map((p) => renderProjectRow(p))}
          {(folders ?? []).map((f) => {
            const folderProjects = filtered.filter((p) => p.folder_id === f.id);
            const isOpen = !collapsedFolders.has(f.id);
            return (
              <div key={f.id}>
                <div
                  className={`crow folder-band${isOpen ? " open" : ""}`}
                  style={{ padding: "var(--d-row-y) var(--d-row-x)" }}
                  onClick={() => toggleFolderCollapsed(f.id)}
                >
                  <svg className="chev" viewBox="0 0 24 24">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                  <b>{f.name}</b>
                  <span className="count">
                    {folderProjects.length} project{folderProjects.length === 1 ? "" : "s"}
                  </span>
                  <div className="grow" />
                  {confirmedStaff && (
                    <RowActionsMenu
                      title="Folder options"
                      items={[
                        { label: "Rename", onClick: () => setFolderModal({ mode: "rename", folder: f }) },
                        {
                          label: "Delete",
                          tone: "danger",
                          onClick: () => deleteFolder.mutate({ folderId: f.id, clientId: id }),
                        },
                      ]}
                    />
                  )}
                </div>
                {isOpen && folderProjects.map((p) => renderProjectRow(p))}
              </div>
            );
          })}
        </div>
      )}

      {newProjectOpen && (
        <NewProjectModal clientId={id} onClose={() => setNewProjectOpen(false)} />
      )}

      {folderModal && (
        <FolderModal
          clientId={id}
          folder={folderModal.mode === "rename" ? folderModal.folder : null}
          onClose={() => setFolderModal(null)}
        />
      )}
    </div>
  );
}
