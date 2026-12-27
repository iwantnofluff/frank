"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useClientDetail } from "@/hooks/use-client";
import { useProject } from "@/hooks/use-project";
import { useCreative } from "@/hooks/use-creative";
import { useNotifications, type NotificationRow } from "@/hooks/use-notifications";
import { BellIcon, HelpIcon, MenuIcon } from "./icons";
import { GlobalSearch } from "./GlobalSearch";
import { ASK_FRANK_EVENT, HELP_OPEN_EVENT, type PanelGo } from "./help-events";
import { HelpPanel } from "./lazy-panels";
import { BRAND } from "@/lib/brand";
import { NotificationsPanel } from "./NotificationsPanel";
import { HeaderBrand } from "./HeaderBrand";
import { AccountMenu } from "./AccountMenu";
import { useIsStaff } from "@/hooks/use-is-staff";
import { ArtworkDecisionModal } from "./ArtworkDecisionModal";
import { AnnouncementWindow } from "./AnnouncementPop";
import { PhoneTabBar } from "./PhoneTabBar";

const STATIC_CRUMBS: Record<string, string> = {
  "/home": "Dashboard",
  "/dashboard": "All Clients",
  "/calendar": "Calendar",
  "/analytics": "Analytics",
  "/visibility": "Client visibility",
  "/settings": "Workspace Settings",
  "/profile": "My Profile",
  "/activity": "Activity",
};

function AllClientsCrumbLink() {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push("/dashboard")}>
      All Clients
    </button>
  );
}

function ClientCrumb({
  clientId,
  knowledge,
}: {
  clientId: string;
  knowledge: boolean;
}) {
  const router = useRouter();
  const { data: client } = useClientDetail(clientId);

  return (
    <>
      <AllClientsCrumbLink />
      <span className="sep">/</span>
      {knowledge ? (
        <>
          <button
            type="button"
            data-warm={`/clients/${clientId}`} onClick={() => router.push(`/clients/${clientId}`)}
          >
            {client?.name ?? "—"}
          </button>
          <span className="sep">/</span>
          <b>Knowledge</b>
        </>
      ) : (
        <b>{client?.name ?? "—"}</b>
      )}
    </>
  );
}

function ProjectCrumb({ projectId, page }: { projectId: string; page?: string }) {
  const router = useRouter();
  const { data: project } = useProject(projectId);

  return (
    <>
      <AllClientsCrumbLink />
      <span className="sep">/</span>
      {project?.client_id ? (
        <button
          title={project.clients?.name ?? "—"}
          type="button"
          data-warm={`/clients/${project.client_id}`} onClick={() => router.push(`/clients/${project.client_id}`)}
        >
          {project.clients?.name ?? "—"}
        </button>
      ) : (
        <b>—</b>
      )}
      <span className="sep">/</span>
      {/* A page of the project's own (Concept Generator, phase176; Report):
          the project, then it. */}
      {page ? (
        <>
          <button title={project?.name ?? "—"} type="button" data-warm={`/projects/${projectId}`} onClick={() => router.push(`/projects/${projectId}`)}>
            {project?.name ?? "—"}
          </button>
          <span className="sep">/</span>
          <b>{page}</b>
        </>
      ) : (
        <b title={project?.name ?? "—"}>{project?.name ?? "—"}</b>
      )}
    </>
  );
}

function CreativeCrumb({ creativeId }: { creativeId: string }) {
  const router = useRouter();
  const { data: creative } = useCreative(creativeId);
  const project = creative?.projects;

  return (
    <>
      <AllClientsCrumbLink />
      <span className="sep">/</span>
      {project?.client_id ? (
        <button
          title={project.clients?.name ?? "—"}
          type="button"
          data-warm={`/clients/${project.client_id}`} onClick={() => router.push(`/clients/${project.client_id}`)}
        >
          {project.clients?.name ?? "—"}
        </button>
      ) : (
        <b>—</b>
      )}
      <span className="sep">/</span>
      {project?.id ? (
        <button
          title={project.name}
          type="button"
          data-warm={`/projects/${project.id}`} onClick={() => router.push(`/projects/${project.id}`)}
        >
          {project.name}
        </button>
      ) : (
        <b>—</b>
      )}
      <span className="sep">/</span>
      {/* No date after it now (direct instruction): it's above the phone. */}
      <b title={creative?.name ?? "—"}>{creative?.name ?? "—"}</b>
    </>
  );
}



function StaticCrumb({ pathname }: { pathname: string }) {
  const match = Object.keys(STATIC_CRUMBS).find((prefix) =>
    pathname.startsWith(prefix),
  );
  return <b title={match ? STATIC_CRUMBS[match] : "Frank"}>{match ? STATIC_CRUMBS[match] : "Frank"}</b>;
}

// Client Settings (direct instruction): All Clients / the client / Client
// Settings.
function ClientSettingsCrumb({ clientId }: { clientId: string }) {
  const router = useRouter();
  const { data: client } = useClientDetail(clientId);
  return (
    <>
      <AllClientsCrumbLink />
      <span className="sep">/</span>
      <button title={client?.name ?? "—"} type="button" data-warm={`/clients/${clientId}`} onClick={() => router.push(`/clients/${clientId}`)}>
        {client?.name ?? "—"}
      </button>
      <span className="sep">/</span>
      {/* Named for the client, as the rail's button is (direct instruction). */}
      <b>{client?.name ? `${client.name} Settings` : "Client Settings"}</b>
    </>
  );
}

function Crumb({ pathname }: { pathname: string }) {
  const settingsMatch = pathname.match(/^\/clients\/([^/]+)\/settings(\/|$)/);
  if (settingsMatch) return <ClientSettingsCrumb clientId={settingsMatch[1]} />;

  const clientMatch = pathname.match(/^\/clients\/([^/]+)(\/knowledge)?\/?$/);
  if (clientMatch) {
    return (
      <ClientCrumb clientId={clientMatch[1]} knowledge={!!clientMatch[2]} />
    );
  }

  const projectMatch = pathname.match(/^\/projects\/([^/]+)(\/concepts|\/report)?\/?$/);
  if (projectMatch) {
    return <ProjectCrumb projectId={projectMatch[1]} page={projectMatch[2] === "/concepts" ? "Concept Generator" : projectMatch[2] ? "Report" : undefined} />;
  }

  const creativeMatch = pathname.match(/^\/creatives\/([^/]+)\/?$/);
  if (creativeMatch) {
    return <CreativeCrumb creativeId={creativeMatch[1]} />;
  }

  return <StaticCrumb pathname={pathname} />;
}

// The header (direct instruction): Frank's logo and the agency's, where
// you are, search, the bell, Help, and your picture with its menu. The "Preview as" switch is gone (each person sees their own view).
// The bell is back for notifications (phase60), its count the unread ones.
export function Topbar({
  userInitials,
  userName,
  userEmail,
}: {
  userInitials: string;
  userName: string | null;
  userEmail: string;
}) {
  const pathname = usePathname();
  const { isStaff, isPending: staffPending } = useIsStaff();
  // On a phone the rail's links open from the menu button, under the header
  // (body.railopen), and close on the next page or a tap elsewhere.
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  if (pathname !== menuPath) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }
  const menuBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    document.body.classList.toggle("railopen", menuOpen);
    if (!menuOpen) return;
    const away = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuBtn.current?.contains(t) && !document.querySelector(".rail")?.contains(t)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => {
      document.removeEventListener("mousedown", away);
      document.body.classList.remove("railopen");
    };
  }, [menuOpen]);
  const [helpOpen, setHelpOpen] = useState(false);
  // Help or Ask Frank (direct instruction, 8 Dec 2026: Ask Frank its own
  // button), one panel; a question from Search asked at once.
  const [helpGo, setHelpGo] = useState<PanelGo | null>(null);
  // Counted, so opening it the same way again still counts.
  const opened = useRef(0);
  const openPanel = (to: PanelGo["to"], question?: string) => {
    const same = helpOpen && helpGo?.to === to && !question;
    opened.current += 1;
    setHelpGo({ to, at: opened.current, question });
    setHelpOpen(!same);
    setNotifOpen(false);
  };
  const [notifOpen, setNotifOpen] = useState(false);
  // Search full screen from the phone's bar (the top bar's own is hidden).
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchPath, setSearchPath] = useState(pathname);
  if (pathname !== searchPath) {
    setSearchPath(pathname);
    setSearchOpen(false);
  }
  // Help asked for at one article from elsewhere (openHelpArticle).
  const [helpStartAt, setHelpStartAt] = useState<{ id: string; at: number } | null>(null);
  useEffect(() => {
    function onOpenHelp(e: Event) {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (!id) return;
      setHelpStartAt({ id, at: Date.now() });
      setHelpOpen(true);
      setNotifOpen(false);
    }
    window.addEventListener(HELP_OPEN_EVENT, onOpenHelp);
    // Search's "Ask Frank: …".
    function onAsk(e: Event) {
      const question = (e as CustomEvent<{ question: string }>).detail?.question;
      if (!question) return;
      opened.current += 1;
      setHelpGo({ to: "ask", at: opened.current, question });
      setHelpOpen(true);
      setNotifOpen(false);
    }
    window.addEventListener(ASK_FRANK_EVENT, onAsk);
    return () => {
      window.removeEventListener(HELP_OPEN_EVENT, onOpenHelp);
      window.removeEventListener(ASK_FRANK_EVENT, onAsk);
    };
  }, []);
  const [deciding, setDeciding] = useState<NonNullable<NotificationRow["creative"]> | null>(null);
  // An announcement opened from the bell, read again (phase218).
  const [reading, setReading] = useState<NonNullable<NotificationRow["announcement"]> | null>(null);
  const router = useRouter();
  const bell = useRef<HTMLButtonElement>(null);
  const { data: notifications } = useNotifications();
  // The team's (Activity on the phone's bar). New versions aren't flagged
  // anywhere now (decided directly, 6 Dec 2026): the current one is named
  // under Sign out, and What's New opens Updates.
  const team = isStaff && !staffPending;
  // The bell counts only what needs you; a new version is a dot on your
  // picture, What's New in its menu (decided directly, 5 Dec 2026).
  const unread = (notifications ?? []).filter((n) => !n.read_at).length;

  return (
    <header className="topbar">
      {/* A phone's only (CSS): the rail's links. */}
      <button
        ref={menuBtn}
        className="bell menubtn"
        type="button"
        title="Menu"
        aria-label="Menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
      >
        <MenuIcon />
      </button>
      <HeaderBrand />
      <div className="crumb">
        <Crumb pathname={pathname} />
      </div>
      <div className="grow" />
      <GlobalSearch phoneOpen={searchOpen} onPhoneClose={() => setSearchOpen(false)} />
      <button
        ref={bell}
        className="bell"
        type="button"
        title="Notifications"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={notifOpen}
        onClick={() => {
          setNotifOpen((o) => !o);
          setHelpOpen(false);
        }}
      >
        <BellIcon />
        {unread > 0 && <span className="cnt">{unread > 99 ? "99+" : unread}</span>}
      </button>
      <NotificationsPanel
        open={notifOpen}
        items={notifications ?? []}
        anchor={bell}
        onClose={() => setNotifOpen(false)}
        onOpenItem={(n) => {
          setNotifOpen(false);
          // An announcement: shown again in its window (phase218).
          if (n.kind === "announcement") {
            if (n.announcement) setReading(n.announcement);
            return;
          }
          // A mention: the project, its Discussion open (phase84).
          if (n.kind === "discussion_mention") {
            if (n.mention) router.push(`/projects/${n.mention.project.id}?panel=discussion`);
            return;
          }
          if (!n.creative) return;
          // A mention in a comment, or a client's comment: the post, at that
          // comment (phase138; a client's too, decided directly 7 Dec 2026,
          // scrolled to on a phone).
          if ((n.kind === "comment_mention" || n.kind === "client_comment") && n.comment) {
            router.push(`/creatives/${n.creative.id}?comment=${n.comment.id}`);
            return;
          }
          // The client's comment or approval: the post itself (phase80).
          if (n.kind !== "artwork_removal") router.push(`/creatives/${n.creative.id}`);
          else setDeciding(n.creative);
        }}
      />
      {deciding && <ArtworkDecisionModal post={deciding} onClose={() => setDeciding(null)} />}
      {reading && <AnnouncementWindow announcement={reading} onClose={() => setReading(null)} closeLabel="Close" />}
      <button
        className="bell askbtn"
        type="button"
        title="Ask Frank"
        aria-label="Ask Frank"
        aria-expanded={helpOpen && helpGo?.to === "ask"}
        onClick={() => openPanel("ask")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG */}
        <img src={BRAND.logomark} alt="" aria-hidden="true" />
        <span>Ask Frank</span>
      </button>
      <button
        className="bell helpbtn"
        type="button"
        title="Help"
        aria-label="Help"
        aria-expanded={helpOpen && helpGo?.to !== "ask"}
        onClick={() => openPanel("help")}
      >
        <HelpIcon />
      </button>
      <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} startAt={helpStartAt} go={helpGo} />
      <span className="tsep" aria-hidden="true" />
      <AccountMenu initials={userInitials} name={userName} email={userEmail} showSettings={isStaff && !staffPending} />
      <PhoneTabBar
        team={team}
        unread={unread}
        notifOpen={notifOpen}
        searchOpen={searchOpen}
        onNotifications={() => {
          setNotifOpen((o) => !o);
          setSearchOpen(false);
          setHelpOpen(false);
        }}
        onSearch={() => {
          setSearchOpen((o) => !o);
          setNotifOpen(false);
          setHelpOpen(false);
        }}
        onLeave={() => {
          setNotifOpen(false);
          setSearchOpen(false);
        }}
      />
    </header>
  );
}
