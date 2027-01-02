"use client";

import { use, useMemo, useState } from "react";
import { SampleBanner } from "@/components/clients/SampleBanner";
import Link from "next/link";
import Loading from "./loading";
import { useStarted } from "@/hooks/use-started";
import { useClientDetail } from "@/hooks/use-client";
import { useProjects, type ProjectListRow } from "@/hooks/use-projects";
import { useProjectCreativeStats } from "@/hooks/use-project-creative-stats";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useProjectFolders, type ProjectFolderRow } from "@/hooks/use-project-folders";
import { useDeleteProjectFolder } from "@/hooks/use-delete-project-folder";
import { useMoveProjectToFolder } from "@/hooks/use-move-project-to-folder";
import { errorMessage } from "@/lib/errors";
import { KBadge } from "@/components/project/KBadge";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import { BrandReminder } from "@/components/clients/BrandReminder";
import { useProjectSortStore, LIST_SORTS, type ListSort } from "@/store/project-sort-store";
import { STAGE } from "@/lib/stage-labels";
import { StarButton } from "@/components/project/StarButton";
import { ProjectHealth } from "@/components/project/ProjectHealth";
import { useStarredProjects } from "@/hooks/use-starred-projects";
import { lazyWindow } from "@/components/ui/lazyWindow";
import { useWarmUp } from "@/components/ui/useWarmUp";

// Opened on a click: loaded then, not with the page (warmed once it settles).
const NewProjectModal = lazyWindow(() => import("@/components/project/NewProjectModal").then((m) => m.NewProjectModal));
const FolderModal = lazyWindow(() => import("@/components/project/FolderModal").then((m) => m.FolderModal));
const WINDOWS = [NewProjectModal.preload, FolderModal.preload];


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
// Status went, and Missed Deadlines came in its place (direct instruction,
// 2 Dec 2026).
const PROJECT_ROW_COLUMNS = "1fr 74px 96px 96px 90px 96px 92px";
// With each project's health this month, for the team (direct instruction,
// 18 Dec 2026), as on the project's page.
const STAFF_ROW_COLUMNS = `${PROJECT_ROW_COLUMNS} 68px`;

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
  const { id } = use(params);
  return useStarted() ? <StartedPage id={id} /> : <Loading />;
}

function StartedPage({ id }: { id: string }) {
  useWarmUp(WINDOWS);
  const {
    data: client,
    isLoading: clientLoading,
    isError: clientError,
  } = useClientDetail(id);
  // For Clients' Most Recent order (phase201).
  // Which are starred, for each row's star (phase213).
  const { data: stars } = useStarredProjects();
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
  const { data: folders } = useProjectFolders(id);
  const deleteFolder = useDeleteProjectFolder();
  const moveProject = useMoveProjectToFolder();
  // A project dragged onto a folder files it there, or onto "No folder" takes
  // it out (direct instruction, 7 Dec 2026). The team only, on the Active
  // tab; a phone has no dragging, so a project's Settings still moves it.
  const [dragging, setDragging] = useState<ProjectListRow | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);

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
    // The order picked (direct instruction), the same three as Clients
    // (direct instruction, 7 Dec 2026; Deadline gone). Latest: the newest
    // post or approval in it, else when it was made.
    const latest = (p: ProjectListRow) => projectStats?.[p.id]?.latestActivityAt ?? p.created_at;
    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "added") return b.created_at.localeCompare(a.created_at);
      return latest(b).localeCompare(latest(a));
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

  const rowColumns = confirmedStaff ? STAFF_ROW_COLUMNS : PROJECT_ROW_COLUMNS;
  // This month, for each project's health.
  const [thisMonth] = useState(() => new Date());
  const canDrag = confirmedStaff && archiveFilter === "active" && (folders?.length ?? 0) > 0;
  // Where a dragged project can land: any folder but its own, or (key
  // "none") out of its folder.
  function dropTarget(key: string, folderId: string | null) {
    if (!dragging || (dragging.folder_id ?? null) === folderId) return {};
    return {
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        // Not on to the table's own, which clears the outline.
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        if (dropOn !== key) setDropOn(key);
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        moveProject.mutate({ projectId: dragging.id, clientId: id, folderId });
        if (folderId) setCollapsedFolders((prev) => {
          const next = new Set(prev);
          next.delete(folderId);
          return next;
        });
        setDragging(null);
        setDropOn(null);
      },
    };
  }

  function renderProjectRow(p: ProjectListRow) {
    const s = projectStats?.[p.id];
    const starred = !!stars?.some((x) => x.id === p.id);
    return (
      <Link
        href={`/projects/${p.id}`}
        prefetch
        className={`crow${canDrag ? " pdrag" : ""}${dragging?.id === p.id ? " dragging" : ""}`}
        style={{ gridTemplateColumns: rowColumns }}
        key={p.id}
        draggable={canDrag}
        onDragStart={(e) => {
          if (!canDrag) return;
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", p.name);
          moveProject.reset();
          // After the drag has begun: changing the rows as it starts stops it.
          setTimeout(() => setDragging(p), 0);
        }}
        onDragEnd={() => {
          setDragging(null);
          setDropOn(null);
        }}
      >
        <div className="cname">
          {/* Just its name, no picture (direct instruction). */}
          <div className="t">
            <b>
              {p.name}
              {/* Starred, it's on your rail (phase213, decided directly 11
                  Dec 2026): after the name, on hover. */}
              {!p.archived_at && <StarButton projectId={p.id} name={p.name} starred={starred} />}
            </b>
            <span className="sub">
              <KBadge delivery={p.delivery} />
              <span>{p.type || "—"}</span>
            </span>
          </div>
        </div>
        {[STAGE.concept, STAGE.production, STAGE.internal, STAGE.review].map((stage) => (
          <div key={stage} className="stagecount ago">
            {statsPending ? "…" : (s?.byStage[stage - 1] ?? 0)}
          </div>
        ))}
        <div className={`stagecount ago${s?.missed ? " missed" : ""}`}>
          {statsPending ? "…" : (s?.missed ?? 0)}
        </div>
        <div className="ago">{formatDate(s?.latestApprovedAt ?? null)}</div>
        {confirmedStaff && (
          <div className="ago pjhealth">
            <ProjectHealth projectId={p.id} projectName={p.name} month={thisMonth} inList empty="—" delivery={p.delivery} />
          </div>
        )}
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
    <div className="pad listpage">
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
              // Made for a computer: not on a phone (decided directly, 6 Dec 2026).
              className="pjlink line phone-hide"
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

      {/* The client's name stays as the rest scrolls, All Projects and the
          headings holding under it (direct instruction, 2 Jan 2027). */}
      <div className="list-scroll">
      {/* The brand at a glance, before the work (direct instruction); the
          stage counts that sat above it went for it (direct instruction),
          each project's own row still counts its posts by stage. */}
      <BrandReminder clientId={id} canEdit={isStaff && !isStaffPending} />

      <div className="secthead">
        <h2>All Projects</h2>
        <div className="filters">
          <div className="tray" role="group" aria-label="Show">
            <button
              aria-pressed={archiveFilter === "active"}
              onClick={() => setArchiveFilter("active")}
              type="button"
            >
              Active ({activeProjects.length})
            </button>
            <button
              aria-pressed={archiveFilter === "archived"}
              onClick={() => setArchiveFilter("archived")}
              type="button"
            >
              Archived ({archivedCount})
            </button>
          </div>
          {/* In place of searching (direct instruction): the order. */}
          <select
            className="sortsel"
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => chooseSort(e.target.value as ListSort)}
          >
            {LIST_SORTS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          {confirmedStaff && <span className="toolsep" />}
          {confirmedStaff && (
            <div className="tray actions">
              <button type="button" aria-haspopup="dialog" aria-expanded={folderModal?.mode === "create"} onClick={() => setFolderModal({ mode: "create" })}>
                Add Folder
              </button>
              <button type="button" data-tour="new-project" aria-haspopup="dialog" aria-expanded={newProjectOpen} onClick={() => setNewProjectOpen(true)}>
                New Project
              </button>
            </div>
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

      {moveProject.isError && <p className="autherr">{errorMessage(moveProject.error, "Couldn't move that project")}</p>}

      {!projectsError && showTable && (
        <div className={`clients${confirmedStaff ? " withhealth" : ""}`} onDragOver={() => dropOn && setDropOn(null)}>
          <div className="crow head" style={{ gridTemplateColumns: rowColumns }}>
            <div>Project</div>
            <div className="ago">Concept</div>
            <div className="ago">In Production</div>
            <div className="ago">Internal Review</div>
            <div className="ago">Client Review</div>
            <div className="ago" title="Posts whose date has passed and aren't live, or are past their Due Date and not approved">
              Missed Deadlines
            </div>
            <div className="ago">Latest Approved</div>
            {confirmedStaff && (
              <div className="ago" title="This month, out of 100, against the workspace: 75 is level with it. Point at one for its parts.">
                Health
              </div>
            )}
          </div>
          {dragging?.folder_id && (
            <div className={`crow folder-band nofolder${dropOn === "none" ? " drop" : ""}`} {...dropTarget("none", null)}>
              Drop here to take {dragging.name} out of its folder
            </div>
          )}
          {unfiled.map((p) => renderProjectRow(p))}
          {(folders ?? []).map((f) => {
            const folderProjects = filtered.filter((p) => p.folder_id === f.id);
            const isOpen = !collapsedFolders.has(f.id);
            return (
              <div key={f.id}>
                <div
                  className={`crow folder-band${isOpen ? " open" : ""}${dropOn === f.id ? " drop" : ""}`}
                  style={{ padding: "var(--d-row-y) var(--d-row-x)" }}
                  onClick={() => toggleFolderCollapsed(f.id)}
                  {...dropTarget(f.id, f.id)}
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
      </div>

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
