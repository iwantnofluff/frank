"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProject } from "@/hooks/use-project";
import { useCreative } from "@/hooks/use-creative";
import { useClientDetail } from "@/hooks/use-client";
import { usePresence } from "@/hooks/use-presence";
import { useStarredProjects } from "@/hooks/use-starred-projects";
import { useStarredClients } from "@/hooks/use-starred-clients";
import { ClientIcon, DashboardIcon, ProjectIcon } from "./icons";
import type { RailSeed } from "@/lib/rail-seed";

function RailLink({
  href,
  label,
  current,
  icon: Icon,
  id,
  labelNode,
  mark,
}: {
  href: string;
  label: string;
  current: boolean;
  icon: React.ComponentType;
  id?: string;
  // What shows under the icon, when it isn't just the label.
  labelNode?: React.ReactNode;
  // In the icon's top right corner (a starred project's star).
  mark?: React.ReactNode;
}) {
  return (
    <Link href={href} prefetch className="rbtn" aria-current={current} title={label} id={id}>
      <span className="ric">
        <Icon />
        {mark}
      </span>
      <span className="rlab">{labelNode ?? label}</span>
    </Link>
  );
}

// The star in a starred one's icon's corner.
const STAR_MARK = (
  <span className="rail-starmark" aria-hidden="true">
    <svg viewBox="0 0 24 24">
      <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
    </svg>
  </span>
);

// A client on the rail, by name, as its projects (direct instruction: "No
// Fluff Projects"): its page. A long name stops at two lines; Projects
// always shows.
function ClientLink({ id, name, current, starred, navId }: { id: string; name: string | null; current: boolean; starred?: boolean; navId?: string }) {
  return (
    <RailLink
      href={`/clients/${id}`}
      label={name ? `${name} Projects` : "Client Projects"}
      labelNode={
        <>
          <span className="rlab-name">{name ?? "\u00a0"}</span> Projects
        </>
      }
      icon={ClientIcon}
      current={current}
      id={navId}
      mark={starred && STAR_MARK}
    />
  );
}

// A project on the rail: its client's name in small capitals above (direct
// instruction, 11 Dec 2026), then its own, then Planner or Project (once:
// "PPC Planner" isn't given it again). Starred and unstarred on its
// client's page, not here (direct instruction, 11 Dec 2026); a starred one
// shows a small star in its icon's corner, inside its hover (direct
// instruction, 11 Dec 2026).
function ProjectLink({
  id,
  name,
  delivery,
  clientName,
  current,
  starred,
}: {
  id: string;
  name: string | null;
  delivery: "scheduled" | "continuous";
  clientName: string | null;
  current: boolean;
  starred?: boolean;
}) {
  const word = delivery === "continuous" ? "Project" : "Planner";
  const shortName = name?.replace(new RegExp(`(^|\\s+)${word}$`, "i"), "") ?? null;
  const label = [clientName, shortName ? `${shortName} ${word}` : name ? word : delivery === "continuous" ? "Project" : "Content Planner"]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="rail-proj">
      <RailLink
        href={`/projects/${id}`}
        label={label}
        labelNode={
          <>
            {clientName && <span className="rlab-client">{clientName}</span>}
            <span className="rlab-name">{shortName || "\u00a0"}</span> {word}
          </>
        }
        icon={ProjectIcon}
        current={current}
        mark={starred && STAR_MARK}
      />
    </div>
  );
}

// Per direct instruction, the rail follows where you are inside a client
// rather than the prototype's syncRail() (Calendar/Analytics/Visibility
// whenever a client is open):
//   always                   — Dashboard (the team's), Clients
//   anywhere inside a client — Clients, the client (by name, its page),
//                              Client Settings
//   a project's table, and a post's review page
//                            — and the project's Content Planner (or Other
//                              Content; current on the table), before
//                              Client Settings
// Knowledge is a page of Client Settings now, and Settings opens from your
// picture's menu at the top right.
//
// Nothing flashes between pages (direct instruction): a project's or post's
// page learns its client from its own data, so while that loads the rail
// keeps the client (and project) it already had rather than dropping them;
// a link that really comes or goes slides in or out with the site's own
// open and close motion (usePresence).
export function NavRail({ seed, team }: { seed: RailSeed | null; team: boolean }) {
  const pathname = usePathname();
  // On a fresh load the server already read this page's client (direct
  // instruction: no delay before it's named), used until the page's own
  // queries answer, and only on the page it was read for.
  const seeded = seed && seed.path === pathname ? seed : null;

  const routeClientId = pathname.match(/^\/clients\/([^/]+)/)?.[1];
  const routeProjectId = pathname.match(/^\/projects\/([^/]+)/)?.[1];
  const routeCreativeId = pathname.match(/^\/creatives\/([^/]+)/)?.[1];
  // The project and review pages only carry their own id in the URL; the
  // client (and, for a post, its project) come from the same cached queries
  // those pages already load, so this adds no extra request.
  const { data: project } = useProject(routeProjectId ?? "");
  const { data: creative } = useCreative(routeCreativeId ?? "");
  const insideClient = !!(routeClientId || routeProjectId || routeCreativeId);

  // The client and project last known, kept while the next page's own data
  // loads and while their links animate out (React's way to keep a value
  // from earlier renders: set while rendering).
  const knownClient = routeClientId ?? project?.client_id ?? creative?.projects?.client_id ?? seeded?.clientId;
  const knownProject = routeProjectId ?? creative?.project_id ?? seeded?.projectId ?? undefined;
  const knownDelivery =
    (routeProjectId ? project?.delivery : creative?.projects?.delivery) ?? seeded?.delivery ?? undefined;
  const knownProjectName =
    (routeProjectId ? project?.name : creative?.projects?.name) ?? seeded?.projectName ?? undefined;
  const [keptClient, setKeptClient] = useState(knownClient);
  const [keptProject, setKeptProject] = useState({ id: knownProject, delivery: knownDelivery, name: knownProjectName });
  if (knownClient && knownClient !== keptClient) setKeptClient(knownClient);
  if (
    knownProject &&
    (knownProject !== keptProject.id || knownDelivery !== keptProject.delivery || knownProjectName !== keptProject.name)
  ) {
    setKeptProject({ id: knownProject, delivery: knownDelivery, name: knownProjectName });
  }
  const clientId = knownClient ?? keptClient;
  const projectId = knownProject ?? keptProject.id;
  const delivery = knownDelivery ?? keptProject.delivery;
  const projectName = knownProjectName ?? keptProject.name;
  // Starred (phase213), on the rail below a separator; the project you're
  // on shows above it only when it isn't one of them (direct instruction,
  // 11 Dec 2026).
  const { data: stars } = useStarredProjects();
  // Clients too (direct instruction, 27 Dec 2026), the same way; the team's.
  const { data: clientStars } = useStarredClients(team);
  const clientStarred = !!clientId && !!clientStars?.some((c) => c.id === clientId);
  const currentStarred = !!projectId && !!stars?.some((p) => p.id === projectId);

  // On a project's table, or its Report (direct instruction, 25 Dec 2026).
  const onProject = (id: string | undefined) => pathname === `/projects/${id}` || pathname === `/projects/${id}/report`;

  // Named for the client (direct instruction): "Casa Carigar Settings".
  const { data: clientRow } = useClientDetail(clientId ?? "");
  const client = clientRow ?? (seeded && seeded.clientId === clientId ? { name: seeded.clientName } : undefined);

  return (
    <nav className="rail" aria-label="Main">
      {/* The corner above, where Frank's logo sits (AppShell): the same
          height the agency's mark took, so the icons below stay put. */}
      <div className="rail-top" aria-hidden="true" />
      {/* The team's Dashboard, first (decided directly, 27 Dec 2026). */}
      {team && <RailLink href="/home" label="Dashboard" icon={DashboardIcon} current={pathname === "/home"} />}
      <RailLink href="/dashboard" label="Clients" icon={ClientIcon} current={pathname.startsWith("/dashboard")} />
      {/* The client you're in: from its page, its settings, a project, a
          table or a post; unless it's starred below. */}
      <RailSlot show={insideClient && !!clientId && !clientStarred} swapKey={clientId}>
        <ClientLink id={clientId ?? ""} name={client?.name ?? null} current={pathname === `/clients/${clientId}`} navId="navClient" />
      </RailSlot>
      {/* The project's table: on it (current) and on its posts (direct
          instruction), unless it's starred below. */}
      <RailSlot show={(!!routeProjectId || !!routeCreativeId) && !!projectId && !currentStarred} swapKey={projectId}>
        <ProjectLink
          id={projectId ?? ""}
          name={projectName ?? null}
          delivery={delivery ?? "scheduled"}
          clientName={client?.name ?? null}
          current={onProject(projectId)}
        />
      </RailSlot>
      {/* Starred clients, then projects, each in the order starred; up to 8
          show before the list scrolls (decided directly, 11 Dec 2026). */}
      {(!!stars?.length || !!clientStars?.length) && (
        <>
          {/* Unnamed, each with its star (direct instruction, 11 Dec
              2026); starred and unstarred on its
              client's page, or for a client on Clients. */}
          <div className="rail-sep" role="separator" />
          <div className="rail-stars" aria-label="Starred clients and projects">
            {clientStars?.map((c) => (
              <ClientLink key={c.id} id={c.id} name={c.name} starred current={pathname === `/clients/${c.id}`} />
            ))}
            {stars?.map((p) => (
              <ProjectLink
                key={p.id}
                id={p.id}
                name={p.name}
                delivery={p.delivery}
                clientName={p.clientName}
                starred
                current={onProject(p.id) || (!!routeCreativeId && projectId === p.id)}
              />
            ))}
          </div>
        </>
      )}
      {/* A client's Settings are on its page, top right, as a project's
          are (direct instruction), not here. */}
      <div className="spacer" />
    </nav>
  );
}

// A rail link that comes and goes: in with the site's opening motion, out
// with its closing one, the links below sliding up or down to make room.
// Its content stays the last client's while it closes (NavRail keeps it).
// Moving straight to another client or project, the link stays and its new
// name slides in like a new screen (direct instruction: the rail moves like
// the rest of the site); not on the first, which the slot's own opening
// already brings in.
function RailSlot({ show, swapKey, children }: { show: boolean; swapKey?: string; children: React.ReactNode }) {
  const { shown, isOpen } = usePresence(show);
  // The key it opened with, forgotten once it has closed.
  const [firstKey, setFirstKey] = useState(show ? swapKey : undefined);
  if (show && swapKey && firstKey === undefined) setFirstKey(swapKey);
  if (!shown && firstKey !== undefined) setFirstKey(undefined);
  if (!shown) return null;
  return (
    <div className={`rail-slot${isOpen ? " is-open" : ""}`}>
      <div key={swapKey} className={`rail-slot-in${firstKey !== undefined && swapKey !== firstKey ? " rail-swap" : ""}`}>
        {children}
      </div>
    </div>
  );
}
