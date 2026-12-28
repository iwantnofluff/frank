"use client";

import { ProjectHealth } from "@/components/project/ProjectHealth";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Loading from "./loading";
import { SampleBanner } from "@/components/clients/SampleBanner";
import { useRouter, useSearchParams } from "next/navigation";
import { useStarted } from "@/hooks/use-started";
import { useProject } from "@/hooks/use-project";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { useDiscussionUnread } from "@/hooks/use-project-discussion";
import { useProjectPresence } from "@/hooks/use-project-presence";
import { PresenceAvatars, firstName } from "@/components/app-shell/PresenceAvatars";
import { useCreatives } from "@/hooks/use-creatives";
import { useHiddenStatusIds } from "@/hooks/use-stage-statuses";
import { useCustomColumns } from "@/hooks/use-custom-columns";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useClientDetail } from "@/hooks/use-client";
import { useProjectHealthAhead } from "@/hooks/use-month-health";
import type { HealthSeed } from "@/lib/health-seed";
import { nextMonthNow, openingMonth } from "@/lib/calendar-weeks";
import { STAGE } from "@/lib/stage-labels";
import { plannedIn } from "@/lib/project-health";
import { useMyAgency } from "@/hooks/use-my-agency";
import { conceptsAllowed } from "@/lib/plans";
import { useMyMembership } from "@/hooks/use-my-membership";
import { seesAllClients } from "@/lib/roles";
import { SplitButton } from "@/components/ui/SplitButton";
import { errorMessage } from "@/lib/errors";
import { matchesFilter, parseMonthParam, parseStatusesParam, POSTS_SHOWN, postMonths, type PostsShown } from "@/lib/post-filters";
import { ProjectCalendarTable } from "@/components/project/ProjectCalendarTable";
import { StarButton } from "@/components/project/StarButton";
import { useStarredProjects } from "@/hooks/use-starred-projects";
import { ContinuousCalendarTable } from "@/components/project/ContinuousCalendarTable";
import { ProjectSettings } from "@/components/project/ProjectSettings";
import { ProjectPanel, type ProjectPanelView } from "@/components/project/ProjectPanel";
import { MobileProject } from "@/components/project/MobileProject";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import { itemWord } from "@/lib/item-word";
import { lazyWindow } from "@/components/ui/lazyWindow";
import { useWarmUp } from "@/components/ui/useWarmUp";

// The post editor opens on a click: loaded then, not with the page (and
// warmed once the page settles, so it still opens at once).
const CreativeModal = lazyWindow(() => import("@/components/creative-review/CreativeModal").then((m) => m.CreativeModal));
const ShareTableModal = lazyWindow(() => import("@/components/project/ShareTableModal").then((m) => m.ShareTableModal));
const WINDOWS = [CreativeModal.preload];


// `health`: its score, on its way from the server (./page.tsx).
export function ProjectPage(props: { id: string; health: Promise<HealthSeed | null> }) {
  // The server doesn't have the project; the rail may have read it before
  // this part of the page starts in the browser. So it starts as the server
  // drew it, or the two don't match and the page is drawn again.
  const started = useStarted();
  return started ? <StartedPage {...props} /> : <Loading />;
}

function StartedPage({ id, health }: { id: string; health: Promise<HealthSeed | null> }) {
  useWarmUp(WINDOWS);
  const { data: project, isLoading: projectLoading, error: projectError } = useProject(id);
  const { data: stars } = useStarredProjects();
  const {
    data: creatives,
    isLoading: creativesLoading,
    isError,
    error,
  } = useCreatives(id);
  // Posts changed by anyone else show at once (phase82): a new post, a
  // stage, a date, a name.
  useLiveUpdates(`creatives:${id}`, [{ table: "creatives", filter: `project_id=eq.${id}` }], [["creatives", id]]);
  const { data: customColumns } = useCustomColumns(id);
  const { isStaff, isPending: isStaffPending } = useIsStaff();
  // Owners and Admins add a project's columns (phase96).
  const { data: myAgency } = useMyAgency();
  const { data: me } = useMyMembership(myAgency?.agencyId);
  // Its Client Feedback column too (direct instruction: a resolve took a
  // while to show elsewhere): a comment made, resolved or edited anywhere
  // in the workspace reloads it. Realtime sends only what this person can
  // read.
  useLiveUpdates(
    `comments-feedback:${id}`,
    [{ table: "comments", filter: `agency_id=eq.${myAgency?.agencyId}` }],
    [["latest-feedback-by-creative"]],
    !!myAgency?.agencyId,
  );
  const isAdmin = !!me && !me.client_id && seesAllClients(me.role);
  const [newBriefOpen, setNewBriefOpen] = useState(false);
  // New Post → Row: a draft row at the top of the table instead of the window.
  const [draftRowOpen, setDraftRowOpen] = useState(false);
  const draftRow = draftRowOpen
    ? {
        onClose: () => setDraftRowOpen(false),
        onCreated: (focusDate: string | null) => {
          setDraftRowOpen(false);
          if (focusDate) setCalendarFocusDate(focusDate);
        },
      }
    : null;
  const [calendarFocusDate, setCalendarFocusDate] = useState<string | null>(null);
  const [archiveFilter, setArchiveFilter] = useState<PostsShown>("active");
  // The project's profile (rename, details, people, folder, client,
  // archive, delete), from its "…" menu now its row's arrow on the client's
  // page has gone (direct instruction).
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  // Its Activity Log or Discussion, in a panel from the right (phase84).
  // A mention in the bell opens it on the Discussion (?panel=discussion).
  const asked = useSearchParams().get("panel");
  const wanted = asked === "discussion" || asked === "activity" ? asked : null;
  const [panel, setPanel] = useState<ProjectPanelView | null>(wanted);
  // Asked again while already here (another mention): opened then too.
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (wanted) setPanel(wanted);
  }
  const [movedNotice, setMovedNotice] = useState<string | null>(null);
  const router = useRouter();
  const phone = usePhoneScreen();
  // From a post's page, "+ New" comes here with the New Post window open
  // (direct instruction: ?new=1), taken off the address so a reload
  // doesn't open it again.
  const query = useSearchParams();
  const askedNew = query.get("new") === "1";
  // A tip's See it in Action (lib/tips.ts): ?row=1 opens a quick-add row.
  const askedRow = query.get("row") === "1";
  const [newHandled, setNewHandled] = useState(false);
  if ((askedNew || askedRow) && !newHandled) {
    setNewHandled(true);
    if (askedNew) setNewBriefOpen(true);
    else {
      setArchiveFilter("active");
      setDraftRowOpen(true);
    }
  }
  useEffect(() => {
    if (askedNew || askedRow) router.replace(`/projects/${id}`, { scroll: false });
  }, [askedNew, askedRow, id, router]);
  // Back from a post's page (?post=, direct instruction): the table opens on
  // its date, its row brought into view and lit (useFocusRow); the address
  // loses it once read.
  // A shared link's starting statuses (?statuses=, picked in Share).
  const askedStatuses = useMemo(() => parseStatusesParam(query.get("statuses")), [query]);
  // And its starting month (?month=, picked in Share); a post asked for
  // (?post=) or just added still goes to its own.
  const askedMonth = useMemo(() => parseMonthParam(query.get("month")), [query]);
  const askedPost = query.get("post");
  const [focusPost, setFocusPost] = useState<string | null>(null);
  const [postHandled, setPostHandled] = useState<string | null>(null);
  if (askedPost && askedPost !== postHandled && creatives && project) {
    setPostHandled(askedPost);
    const post = creatives.find((c) => c.id === askedPost && !c.archived_at);
    if (post) {
      const date = project.delivery === "continuous" ? post.due_on : post.scheduled_at;
      if (date) setCalendarFocusDate(date);
      setFocusPost(post.id);
    }
  }
  useEffect(() => {
    if (askedPost && postHandled === askedPost) router.replace(`/projects/${id}`, { scroll: false });
  }, [askedPost, postHandled, id, router]);

  // Which statuses hide their posts (phase143), before the posts are
  // drawn, so a hidden one never shows for a moment. Read here and kept
  // for the tables, which filter with it.
  const { data: hiddenStatuses, isPending: hiddenPending } = useHiddenStatusIds();
  const isLoading = projectLoading || creativesLoading || hiddenPending;
  const columns = customColumns ?? [];
  // Fails closed like every other isStaff gate this session: hidden/
  // read-only while still resolving, not shown/editable by default.
  const confirmedStaff = isStaff && !isStaffPending;
  // The month the table, Board or Calendar shows, for the health pill.
  // Until it says, the one it will open on, so the pill needn't wait for it.
  const [shownMonth, setShownMonth] = useState<Date | null>(null);
  const [today] = useState(() => new Date());
  const opensOn = calendarFocusDate ?? askedMonth;
  const activeCreatives = useMemo(
    () => (creatives ?? []).filter((c) => !c.archived_at),
    [creatives],
  );
  // With no month asked for: this month, or next once it has this week in it
  // (openingMonth). Which needs the posts, on the days it could be either.
  const homeMonth = useMemo(
    () => openingMonth(activeCreatives.filter((c) => c.stage !== STAGE.cancelled).map((c) => (project?.delivery === "continuous" ? c.due_on : c.scheduled_at)), today),
    [activeCreatives, project?.delivery, today],
  );
  const monthKnown = !!shownMonth || !!opensOn || !nextMonthNow(today) || (!!creatives && !!project);
  const healthMonth = useMemo(() => shownMonth ?? (opensOn ? new Date(opensOn) : homeMonth), [shownMonth, opensOn, homeMonth]);
  useProjectHealthAhead(id, healthMonth, confirmedStaff && !phone && monthKnown, health);
  // The sample client's posts aren't scored.
  const { data: client } = useClientDetail(project?.client_id ?? "");
  // Who else on the team has this project open (phase82): the team only.
  const present = useProjectPresence(id, { viewing: null, editing: false }, confirmedStaff);
  // Each person's own count of Discussion messages they haven't seen
  // (phase230), kept live as others write.
  const unread = useDiscussionUnread(id, confirmedStaff).data ?? 0;
  useLiveUpdates(
    `discussion-unread:${id}`,
    [{ table: "project_discussion", filter: `project_id=eq.${id}` }],
    [["discussion-unread", id]],
  );
  // Entry point lives here rather than the topbar, same as the prototype's
  // own #briefWrap (only shown on the calendar view, not as a global nav
  // item) — docs/parity-gaps.md.
  const showNewBrief = confirmedStaff;

  // useCreatives now returns archived (deleted) posts too, same as
  // useProjects does for archived projects, so they can be seen and
  // restored — Active/Archived toggle mirrors the client workspace
  // page's own exact pattern.
  const visibleCreatives = useMemo(
    () =>
      (creatives ?? []).filter((c) =>
        archiveFilter === "all" ? true : archiveFilter === "active" ? !c.archived_at : !!c.archived_at,
      ),
    [creatives, archiveFilter],
  );

  const healthExpected = useMemo(() => {
    const start = new Date(healthMonth.getFullYear(), healthMonth.getMonth(), 1);
    const end = new Date(healthMonth.getFullYear(), healthMonth.getMonth() + 1, 1);
    return client?.is_sample === false && activeCreatives.some((c) => plannedIn({ scheduledAt: c.scheduled_at, dueOn: c.due_on }, start, end));
  }, [client, activeCreatives, healthMonth]);

  // Not on this project, or it's gone: said plainly, not an empty page
  // (direct instruction: the Table's link is shared with clients).
  if (projectError) {
    const hidden = (projectError as { code?: string }).code === "PGRST116";
    return (
      <div className="pad">
        <div className="empty">
          <b>{hidden ? "This Table isn\u2019t available" : "Couldn\u2019t load this Table"}</b>
          <span>
            {hidden ? "You may not be on this project. Ask whoever sent the link to add you." : errorMessage(projectError, "Unknown error")}
          </span>
        </div>
      </div>
    );
  }

  // On a phone, the posts as cards (direct instruction): the client and
  // project, then MobileProject. Adding, the project's panels and settings,
  // and Archived stay on a computer.
  if (phone) {
    return (
      <div className="pad mprojpage">
        <p className="mproj-client">{project?.clients?.name ?? ""}</p>
        <h1 className="h1">{project?.name ?? "Project"}</h1>
        {isError && (
          <div className="empty">
            <b>Couldn&rsquo;t load this project</b>
            <span>{errorMessage(error, "Unknown error")}</span>
          </div>
        )}
        {!isError && creatives && project && (
          <MobileProject
            creatives={activeCreatives}
            delivery={project.delivery}
            isStaff={confirmedStaff}
            projectId={id}
            clientId={project.client_id ?? null}
            focusPostId={focusPost}
            initialMonth={askedMonth}
          />
        )}
      </div>
    );
  }

  // All, Active or Archived, as a dropdown like the other filters (direct
  // instruction, 3 Dec 2026), Active at first; for the team.
  const word = itemWord(project?.delivery);
  const archiveSwitch = (
    <select className="sort" value={archiveFilter} aria-label={word.many} onChange={(e) => setArchiveFilter(e.target.value as PostsShown)}>
      {POSTS_SHOWN.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  const tableShown =
    !isError && !!creatives && (project?.delivery === "scheduled" || (project?.delivery === "continuous" && (visibleCreatives.length > 0 || draftRowOpen)));

  return (
    // projpage: the table scrolls in place under its own sticky headers,
    // the page above it staying put (direct instruction).
    <div className="pad projpage">
      <SampleBanner clientId={project?.client_id} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        {/* On one line, the end of a long name cut short (direct instruction:
            it wrapped on a narrower window); in full on hover. */}
        <div className="projhead-t">
          {/* Its star after the name (direct instruction, 11 Dec 2026), as
              on its client's page: on hover, always once starred. */}
          <div className="projhead-name">
          <h1 className="h1" title={project ? (project.delivery === "scheduled" ? `${project.clients?.name ?? "—"} — ${project.name}` : project.name) : undefined}>
            {/* The client, a thin vertical rule, then the project (direct
                instruction). Screen readers hear a dash between them. */}
            {project && project.delivery === "scheduled" ? (
              <>
                {project.clients?.name ?? "—"}
                <span className="h1sep"> — </span>
                {project.name}
              </>
            ) : (
              (project?.name ?? "Project")
            )}
          </h1>
          {project && !project.archived_at && (
            <StarButton projectId={project.id} name={project.name} starred={!!stars?.some((p) => p.id === project.id)} />
          )}
          </div>
          {(!project || project.delivery !== "scheduled") && (
            <p className="sub">
              {project?.clients?.name ?? "—"}
              {project && (
                <>
                  {" "}
                  · {project.delivery === "scheduled" ? "Content Planner" : "Project"}
                </>
              )}
            </p>
          )}
        </div>
        <div className="hdr-acts" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {/* Who else on the team has this project open (phase82). */}
          <PresenceAvatars
            people={present}
            // The name on hover; someone editing says what (direct
            // instruction: "Hardik is editing").
            describe={(p) => {
              const post = p.viewing ? creatives?.find((c) => c.id === p.viewing)?.name : null;
              return p.editing ? `${firstName(p.name)} is editing${post ? ` ${post}` : ""}` : p.name;
            }}
          />
          {/* Where there's no table to hold it (Other Content with nothing
              to show), Active and Archived stay here. Not while the page is
              still loading: it showed for a moment, then went into the
              table's toolbar (reported directly, 25 Dec 2026). */}
          {confirmedStaff && !isLoading && project?.delivery === "continuous" && !tableShown && archiveSwitch}
          {/* The project's own icons (direct instruction, in place of the
              "…" menu; no separator before them since 6 Dec 2026):
              Discussion (the chat icon, "chatting" from the Noun Project),
              Activity Log ("textleft", Noun Project 1879085, supplied) and
              Settings (the rail's). The team only. Discussion and Activity
              Log stay lit while open, and close on a second press (direct
              instruction, 6 Dec 2026). */}
          {confirmedStaff && project && (
            <>
              {/* In one tray (direct instruction, 18 Dec 2026). */}
              <div className="tray actions">
              <button
                type="button"
                className="pjlink"
                aria-label="Discussion"
                title={unread > 0 && panel !== "discussion" ? `Discussion, ${unread} unread` : "Discussion"}
                aria-expanded={panel === "discussion"}
                onClick={() => setPanel((p) => (p === "discussion" ? null : "discussion"))}
              >
                <svg viewBox="0 0 1200 1200" aria-hidden="true">
                  <path d="m1089.8 75.918h-979.59c-53.879 0-97.961 44.082-97.961 97.961v646.53c0 53.879 44.082 97.961 97.961 97.961h68.57v183.67c0 9.7969 4.8984 17.145 12.246 22.039 2.4492 2.4492 7.3477 2.4492 12.246 2.4492s9.7969-2.4492 14.695-4.8984l276.73-203.27h597.55c53.879 0 97.961-44.082 97.961-97.961l-0.003906-646.53c-2.4492-53.879-46.531-97.961-100.41-97.961zm48.98 742.04c0 26.938-22.039 48.98-48.98 48.98l-604.9-0.003906c-4.8984 0-9.7969 2.4492-14.695 4.8984l-244.9 181.22v-159.18c0-14.695-9.7969-24.488-24.488-24.488h-90.613c-26.938 0-48.98-22.039-48.98-48.98v-646.53c0-26.938 22.039-48.98 48.98-48.98h982.04c26.938 0 48.98 22.039 48.98 48.98v644.08z" />
                  <path d="m960 325.71h-720c-14.695 0-24.488 9.7969-24.488 24.488 0 14.695 9.7969 24.488 24.488 24.488h720c14.695 0 24.488-9.7969 24.488-24.488s-9.793-24.488-24.488-24.488z" />
                  <path d="m960 470.2h-720c-14.695 0-24.488 9.7969-24.488 24.488 0 14.695 9.7969 24.488 24.488 24.488h720c14.695 0 24.488-9.7969 24.488-24.488s-9.793-24.488-24.488-24.488z" />
                  <path d="m960 617.14h-720c-14.695 0-24.488 9.7969-24.488 24.488 0 14.695 9.7969 24.488 24.488 24.488h720c14.695 0 24.488-9.7969 24.488-24.488 0-14.695-9.793-24.488-24.488-24.488z" />
                </svg>
                {unread > 0 && panel !== "discussion" && (
                  <span className="pj-unread" aria-hidden="true">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </button>
              <button
                type="button"
                className="pjlink"
                aria-label="Activity Log"
                title="Activity Log"
                aria-expanded={panel === "activity"}
                onClick={() => setPanel((p) => (p === "activity" ? null : "activity"))}
              >
                <svg viewBox="140 140 920 920" className="pj-zoomed" aria-hidden="true">
                  <path d="m222.14 788.93v-53.98h755.71v53.98h-755.71zm0-377.86h701.73v53.977h-701.73zm0-161.94h539.8v53.98h-539.8zm593.78 377.86h-593.78v-53.98h593.78v53.98zm-107.96 323.88h-485.82v-53.977h485.82v53.977z" />
                </svg>
              </button>
              {/* The client's Report, beside Settings (decided directly,
                  25 Dec 2026), with the prototype's Analytics icon. */}
              <Link className="pjlink line" href={`/projects/${id}/report`} aria-label="Report" title="Report">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20h16" />
                  <rect x="5.5" y="12" width="3.5" height="5" rx="1" />
                  <rect x="10.25" y="8" width="3.5" height="9" rx="1" />
                  <rect x="15" y="4" width="3.5" height="13" rx="1" />
                </svg>
              </Link>
              <button
                type="button"
                className="pjlink line"
                aria-label="Settings"
                title="Settings"
                aria-haspopup="dialog"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen(true)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-3-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H2.5a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-3l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V2.5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 3 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
                </svg>
              </button>
              </div>
              {/* How the month shown is going (decided directly, 14 Dec
                  2026), after Settings (direct instruction). */}
              {monthKnown && <ProjectHealth projectId={id} projectName={project.name} month={healthMonth} delivery={project.delivery} expected={healthExpected} sent={health} />}
            </>
          )}
          {/* The planner's concepts (phase176; the project's, decided
              directly), on Agency and Enterprise. */}
          {confirmedStaff && project?.delivery === "scheduled" && conceptsAllowed(myAgency?.plan) && (
            <>
              <span className="toolsep" />
              <Link className="btn concept-gen-btn" href={`/projects/${id}/concepts`} title="Concept Generator" aria-label="Concept Generator">
                {/* A lightbulb, drawn for this (the prototype has none). */}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 18h6" />
                  <path d="M10 21h4" />
                  <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2v.5h5V16c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" />
                </svg>
                {/* Just the lightbulb on a narrower window, named on hover. */}
                <span className="cg-l">Concept Generator</span>
              </Link>
            </>
          )}
          {/* Share the Table with clients who sign in (direct
              instruction), as the post page's Share sits beside + New. */}
          {confirmedStaff && project && (
            <>
              <span className="toolsep" />
              <button type="button" className="btn primary" aria-label="Share Table" onClick={() => setShareOpen(true)}>
                Share
              </button>
            </>
          )}
          {showNewBrief && project && (
            <SplitButton
              // "+ New" (direct instruction), its full name for screen readers.
              // Just "+" on a narrower window, as on a post's page.
              label={
                <span>
                  +<span className="newpost-l"> New</span>
                </span>
              }
              ariaLabel={`New ${itemWord(project.delivery).one}`}
              onClick={() => setNewBriefOpen(true)}
              menuLabel="How to add it"
              items={[
                { label: "Window", hint: "The full form", onClick: () => setNewBriefOpen(true) },
                {
                  label: "Row",
                  hint: "Quick add in row",
                  onClick: () => {
                    setArchiveFilter("active");
                    setDraftRowOpen(true);
                  },
                },
              ]}
            />
          )}
        </div>
      </div>

      {movedNotice && (
        <p className="sub" role="status" style={{ margin: "0 0 4px" }}>
          {movedNotice}
        </p>
      )}

      {isError && (
        <div className="empty">
          <b>Couldn&rsquo;t load this project</b>
          <span>{errorMessage(error, "Unknown error")}</span>
        </div>
      )}

      {!isError && !isLoading && project?.delivery === "continuous" && archiveFilter !== "archived" && visibleCreatives.length === 0 && !draftRowOpen && (
        <div className="empty">
          <b>No assets yet</b>
          <span>
            {showNewBrief
              ? "Use New Asset above to add the first one."
              : "Your team hasn't briefed anything here yet."}
          </span>
        </div>
      )}

      {!isError && !isLoading && project?.delivery === "continuous" && archiveFilter === "archived" && visibleCreatives.length === 0 && (
        <div className="empty">
          <b>No archived assets</b>
          <span>Nothing has been deleted yet.</span>
        </div>
      )}

      {!isError && creatives && project?.delivery === "scheduled" && (
        <ProjectCalendarTable
          key={calendarFocusDate ?? "default"}
          projectId={id}
          projectName={project.name}
          creatives={visibleCreatives}
          archiveMode={archiveFilter}
          archiveSwitch={confirmedStaff ? archiveSwitch : undefined}
          customColumns={columns}
          defaultHidden={project.default_hidden_columns ?? []}
          defaultOrder={project.default_column_order}
          columnLabels={project.column_labels ?? {}}
          canAddColumns={isAdmin}
          isStaff={confirmedStaff}
          onMonth={setShownMonth}
          initialFocusDate={calendarFocusDate ?? askedMonth}
          homeMonth={homeMonth}
          focusPostId={focusPost}
          draftRow={draftRow}
          initialStatuses={askedStatuses}
        />
      )}

      {!isError && creatives && project?.delivery === "continuous" && (visibleCreatives.length > 0 || draftRowOpen) && (
        <ContinuousCalendarTable
          key={calendarFocusDate ?? "default"}
          projectId={id}
          projectName={project.name}
          creatives={visibleCreatives}
          archiveMode={archiveFilter}
          archiveSwitch={confirmedStaff ? archiveSwitch : undefined}
          customColumns={columns}
          defaultHidden={project.default_hidden_columns ?? []}
          defaultOrder={project.default_column_order}
          columnLabels={project.column_labels ?? {}}
          canAddColumns={isAdmin}
          isStaff={confirmedStaff}
          onMonth={setShownMonth}
          initialFocusDate={calendarFocusDate ?? askedMonth}
          homeMonth={homeMonth}
          focusPostId={focusPost}
          draftRow={draftRow}
          initialStatuses={askedStatuses}
        />
      )}

      <ProjectPanel projectId={id} projectName={project?.name ?? "Project"} clientName={project?.clients?.name ?? null} view={panel} onClose={() => setPanel(null)} />

      {shareOpen && project && (
        <ShareTableModal
          projectId={id}
          projectName={project.name}
          planner={project.delivery === "scheduled"}
          clientId={project.client_id}
          clientName={project.clients?.name ?? "the client"}
          isAdmin={isAdmin}
          // Counted for the statuses picked (direct instruction), as the
          // Table will show them: hidden ones (phase143) left out.
          feedbackColumn={project.column_labels?.clientFeedback ?? "Client Feedback"}
          monthsFor={(statuses) =>
            postMonths(
              activeCreatives
                .filter((c) => matchesFilter(c, { statuses, platform: "all", hidden: hiddenStatuses }))
                .map((c) => (project.delivery === "continuous" ? c.due_on : c.scheduled_at)),
            )
          }
          onClose={() => setShareOpen(false)}
        />
      )}
      {settingsOpen && project && (
        <ProjectSettings
          projectId={id}
          clientId={project.client_id}
          onClose={() => setSettingsOpen(false)}
          onDeleted={() => router.push(`/clients/${project.client_id}`)}
          onMoved={(notice) => {
            setSettingsOpen(false);
            setMovedNotice(notice);
          }}
        />
      )}

      {newBriefOpen && project && (
        <CreativeModal
          mode="create"
          projectId={id}
          clientId={project.client_id}
          delivery={project.delivery}
          onClose={() => setNewBriefOpen(false)}
          onCreated={(scheduledAt, dueOn) => {
            if (scheduledAt) setCalendarFocusDate(scheduledAt);
            if (dueOn) setCalendarFocusDate(dueOn);
          }}
        />
      )}
    </div>
  );
}
