"use client";

import { useClientSortStore, LIST_SORTS, type ListSort } from "@/store/project-sort-store";
import { useMemo, useState } from "react";
import { useTouring } from "@/lib/use-touring";
import Link from "next/link";
import Loading from "./loading";
import { useStarted } from "@/hooks/use-started";
import { useClients } from "@/hooks/use-clients";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { seesAllClients } from "@/lib/roles";
import { useAgencyCreativeStats } from "@/hooks/use-agency-creative-stats";
import { useClientListStats } from "@/hooks/use-client-list-stats";
import { useIsStaff } from "@/hooks/use-is-staff";
import { SearchIcon } from "@/components/app-shell/icons";
import { ClientModal } from "@/components/clients/ClientModal";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { errorMessage } from "@/lib/errors";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useMyProfile, useMyFirstName } from "@/hooks/use-my-profile";
import { addressed, pickGreeting } from "@/lib/greetings";
import { ClientStarButton } from "@/components/project/StarButton";
import { useStarredClients } from "@/hooks/use-starred-clients";
import { useClientUsers } from "@/hooks/use-client-users";
import { useNotifications } from "@/hooks/use-notifications";
import { hrefOf, mentionClientId, showMentions } from "@/components/app-shell/MentionPop";

type Filter = "active" | "archived";

// Status went, and the team gets Client Users after Client, the full
// names wrapping onto more lines as they need (direct instruction, 2 Dec
// 2026).
const CLIENT_ROW_COLUMNS = "1fr 96px 92px";
const CLIENT_ROW_COLUMNS_WITH_USERS = "minmax(0, 1fr) minmax(0, 1fr) 96px 92px";

function clientInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function DashboardPage() {
  return useStarted() ? <StartedPage /> : <Loading />;
}

function StartedPage() {
  const { data: clients, isLoading, isError, error } = useClients();
  const { data: agency } = useMyAgency();
  // isPending: true the whole time there's no data yet, so the stats never
  // flash a false "done, no data" state (the same shape as the isStaff
  // loading-flash bug).
  const { data: creativeStats, isPending: statsLoading } =
    useAgencyCreativeStats();
  const { data: clientListStats, isPending: clientStatsPending } =
    useClientListStats();
  const { isStaff, isPending: isStaffPending } = useIsStaff();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("active");
  const [newClientOpen, setNewClientOpen] = useState(false);
  // Fails closed like every other isStaff gate in this app: hidden while
  // still resolving, not shown by default.
  const confirmedStaff = isStaff && !isStaffPending;
  // Only Owners and Admins may add a client (clients_insert,
  // is_unrestricted_staff); a User's New Client only ended in a
  // row-level security error (reported directly), so they don't see it.
  const { data: me } = useMyMembership(agency?.agencyId);
  const canAddClient = confirmedStaff && !!me && !me.client_id && seesAllClients(me.role);
  const { data: clientUsers, isPending: clientUsersPending } = useClientUsers(confirmedStaff);
  // Starred, for the rail and the Dashboard's Favourites (phase251).
  const { data: starred } = useStarredClients(confirmedStaff);
  const rowColumns = confirmedStaff ? CLIENT_ROW_COLUMNS_WITH_USERS : CLIENT_ROW_COLUMNS;
  // Your unread mentions on each client (direct instruction): its count
  // opens them at the bottom right again, dismissed ones included.
  const { data: notifications } = useNotifications();
  const mentionsByClient = useMemo(() => {
    const by: Record<string, string[]> = {};
    for (const n of notifications ?? []) {
      const clientId = mentionClientId(n);
      if (n.read_at || !clientId || !hrefOf(n)) continue;
      (by[clientId] ??= []).push(n.id);
    }
    return by;
  }, [notifications]);

  const touring = useTouring();
  const filtered = useMemo(() => {
    if (!clients) return [];
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      // A hidden sample client is archived, but isn't one of the agency's
      // archived clients (phase146): never listed there.
      // While a walkthrough runs, a hidden sample is listed too, so it can
      // show where a client is opened from (phase147).
      const matchesFilter =
        filter === "active" ? !c.archived_at || (touring && c.is_sample) : !!c.archived_at && !c.is_sample;
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.industry ?? "").toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [clients, query, filter, touring]);
  // In the order picked, the same three as a client's projects (direct
  // instruction, 7 Dec 2026): the newest activity first (the Last Activity
  // column, else when it was added), A to Z, or the newest added first.
  const { sort, setSort } = useClientSortStore();
  const sorted = useMemo(() => {
    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
    const list = [...filtered];
    if (sort === "name") return list.sort(byName);
    if (sort === "added") return list.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "") || byName(a, b));
    // No activity yet: when it was added, as a project's is.
    const latest = (c: { id: string; created_at?: string }) => clientListStats?.[c.id]?.lastActivityAt ?? c.created_at ?? "";
    return list.sort((a, b) => latest(b).localeCompare(latest(a)) || byName(a, b));
  }, [filtered, sort, clientListStats]);

  const activeCount = clients?.filter((c) => !c.archived_at).length ?? 0;
  const { data: currentUser } = useCurrentUser();
  const { isPending: profilePending } = useMyProfile();
  const firstName = useMyFirstName();
  const greeting =
    currentUser && !profilePending
      ? addressed(firstName, pickGreeting(currentUser.last_sign_in_at ?? currentUser.id))
      : null;
  const { data: logoUrls } = useAvatarUrls((clients ?? []).map((c) => c.logo_asset_id));

  return (
    <div className="pad dash-page listpage">
      {/* No title on a phone (direct instruction, 5 Dec 2026): its bar says
          where you are. */}
      <h1 className="h1 phone-hide">Clients</h1>
      {/* Per direct instruction: a greeting by first name, a different one
          each sign-in, in place of the active-client count (which the stat
          below already shows). */}
      <p className="sub greeting phone-hide">{greeting ?? "\u00a0"}</p>

      {/* The title stays as the rest scrolls, All Clients and the headings
          holding under it, as on a client's page (direct instruction). */}
      <div className="list-scroll">
      {/* Not on a phone (direct instruction, 7 Dec 2026: not needed there). */}
      <div className="stats phone-hide">
        {/* The count, then under it what it counts in bold, a rule, and
            which (direct instruction, 7 Dec 2026): "4 / Clients | Active". */}
        <Stat n={activeCount} one="Client" many="Clients" label="Active" />
        <Stat n={statsLoading ? null : (creativeStats?.liveProjects ?? 0)} one="Project" many="Projects" label="Active" />
        <Stat n={statsLoading ? null : (creativeStats?.waitingOnApproval ?? 0)} one="Post" many="Posts" label="Waiting Approval" flag />
        <Stat n={statsLoading ? null : (creativeStats?.feedbackToAction ?? 0)} one="Post" many="Posts" label="Waiting Feedback" flag />
      </div>

      <div className="listsearch">
        <SearchIcon />
        <input
          placeholder="Search clients you work with"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="secthead">
        <h2>All Clients</h2>
        <div className="filters">
          <div className="tray" role="group" aria-label="Show">
            <button aria-pressed={filter === "active"} onClick={() => setFilter("active")} type="button">
              Active ({activeCount})
            </button>
            <button aria-pressed={filter === "archived"} onClick={() => setFilter("archived")} type="button">
              Archived ({clients?.filter((c) => c.archived_at && !c.is_sample).length ?? 0})
            </button>
          </div>
          <select className="sortsel" aria-label="Sort clients" value={sort} onChange={(e) => setSort(e.target.value as ListSort)}>
            {LIST_SORTS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          {canAddClient && <span className="toolsep" />}
          {canAddClient && (
            <button
              className="btn sm"
              type="button"
              data-tour="new-client"
              onClick={() => setNewClientOpen(true)}
            >
              New Client
            </button>
          )}
        </div>
      </div>

      {isError && (
        <div className="empty">
          <b>Couldn&rsquo;t load clients</b>
          <span>{errorMessage(error, "Unknown error")}</span>
        </div>
      )}

      {!isError && !isLoading && filtered.length === 0 && (
        <div className="empty">
          <b>
            {query
              ? `No clients match “${query}”`
              : filter === "archived"
                ? "No archived clients"
                : "No clients yet"}
          </b>
          <span>
            {query
              ? "Try a different name."
              : "Archived accounts keep their history and stop counting toward your plan."}
          </span>
        </div>
      )}

      {!isError && filtered.length > 0 && (
        <div className="clients" data-tour="clients">
          <div className="crow head" style={{ gridTemplateColumns: rowColumns }}>
            <div>Client</div>
            {confirmedStaff && <div className="cusers">Client Users</div>}
            <div className="ago">Projects</div>
            <div className="ago">Last Activity</div>
          </div>
          {sorted.map((c) => {
            const mentions = mentionsByClient[c.id] ?? [];
            const users = clientUsers?.[c.id] ?? [];
            return (
            <Link
              href={`/clients/${c.id}`}
              prefetch
              className="crow"
              style={{ gridTemplateColumns: rowColumns }}
              key={c.id}
            >
              <div className="cname">
                <div
                  className="logo"
                  style={{ background: c.accent_colour || "#6B7280" }}
                >
                  {/* A client with a logo: blank until it's here, never its
                      initials first (direct instruction: no flashing in). */}
                  {c.logo_asset_id ? (
                    logoUrls?.[c.logo_asset_id] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
                      <img src={logoUrls[c.logo_asset_id]} alt="" loading="lazy" decoding="async" />
                    ) : null
                  ) : (
                    clientInitials(c.name)
                  )}
                </div>
                <div className="t">
                  <b>
                    {c.name}
                    {c.is_sample && <span className="tag amber sample-tag">Sample</span>}
                    {confirmedStaff && starred && <ClientStarButton clientId={c.id} name={c.name} starred={starred.some((s) => s.id === c.id)} />}
                    {mentions.length > 0 && (
                      // In the row's link, so a span that acts as a button
                      // rather than a button inside it.
                      <span
                        className="cmentions"
                        role="button"
                        tabIndex={0}
                        title="Show your unread mentions"
                        aria-label={`${mentions.length} unread ${mentions.length === 1 ? "mention" : "mentions"}, show them`}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          showMentions(mentions);
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter" && e.key !== " ") return;
                          e.preventDefault();
                          e.stopPropagation();
                          showMentions(mentions);
                        }}
                      >
                        {mentions.length > 99 ? "99+" : mentions.length}
                      </span>
                    )}
                  </b>
                  <span>{c.industry || "—"}</span>
                </div>
              </div>
              {confirmedStaff && (
                <div className="cusers">
                  {clientUsersPending ? (
                    "…"
                  ) : users.length ? (
                    users.map((u, i) => (
                      <span key={u.userId} className={u.accepted ? undefined : "invited"} title={u.accepted ? undefined : "Invited, not signed up yet"}>
                        {u.name}
                        {i < users.length - 1 ? "," : ""}
                      </span>
                    ))
                  ) : (
                    "—"
                  )}
                </div>
              )}
              <div className="ago">
                {clientStatsPending ? "…" : (clientListStats?.[c.id]?.activeProjectCount ?? 0)}
              </div>
              <div className="ago">
                {clientStatsPending ? "…" : formatDate(clientListStats?.[c.id]?.lastActivityAt ?? null)}
              </div>
            </Link>
            );
          })}
        </div>
      )}
      </div>

      {newClientOpen && agency && (
        <ClientModal
          agencyId={agency.agencyId}
          // The sample client doesn't count towards the limit (phase145).
          activeClientCount={clients?.filter((c) => !c.archived_at && !c.is_sample).length ?? 0}
          onClose={() => setNewClientOpen(false)}
        />
      )}


    </div>
  );
}

// A count box: the number, then under it what it counts in bold, a thin
// rule, and which (direct instruction, 7 Dec 2026). "…" while it loads; a
// flagged count in amber.
function Stat({ n, one, many, label, flag = false }: { n: number | null; one: string; many: string; label: string; flag?: boolean }) {
  return (
    <div className="stat">
      <div className={`n${n !== null && flag ? " flag" : ""}`}>{n === null ? "…" : n}</div>
      <div className="l">
        <b>{n === 1 ? one : many}</b>
        <span className="stat-sep" aria-hidden="true" />{" "}
        {label}
      </div>
    </div>
  );
}
