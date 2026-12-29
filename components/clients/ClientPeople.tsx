"use client";

import { useState } from "react";
import Link from "next/link";
import { PersonProjectsModal } from "@/components/clients/PersonProjectsModal";
import { PersonTypeMenu } from "@/components/clients/PersonTypeMenu";
import { PillMenu } from "@/components/project/PillMenu";
import { SortBy } from "@/components/project/SortMenu";
import { usePersonActions } from "@/components/team/PersonActions";
import { InfoTip } from "@/components/ui/InfoTip";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { SortHead, inOrder, type ColumnSort } from "@/components/ui/SortHead";
import { useSetClientApprover } from "@/hooks/use-approval-rights";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { useClientPeople, useSetPersonProjects, type ClientPerson } from "@/hooks/use-project-access";
import { useTeamMembers } from "@/hooks/use-team-members";
import { avatarColour } from "@/lib/avatar-colour";
import { errorMessage } from "@/lib/errors";
import { initials } from "@/lib/initials";
import { addedAt, addedOn, inviteNote } from "@/lib/member-dates";
import { ROLE_LABELS, ROLE_ORDER, seesAllClients } from "@/lib/roles";
import { teamRoleLabel } from "@/lib/team-roles";

const COLUMNS = "minmax(150px, 1.2fr) minmax(0, 1.5fr) minmax(0, 1.2fr) 100px 88px 96px 98px";
const GAP = "clamp(12px, 1.4vw, 24px)";

type Key = "name" | "type" | "email" | "date" | "role" | "approves" | "status";
const USUAL: ColumnSort<Key> = { key: "date", dir: "asc" };
const SORTS: { key: Key; label: string; short: [string, string]; names: [string, string] }[] = [
  { key: "name", label: "Name", short: ["A–Z", "Z–A"], names: ["A to Z", "Z to A"] },
  { key: "type", label: "Role Type", short: ["A–Z", "Z–A"], names: ["A to Z", "Z to A"] },
  { key: "email", label: "Email", short: ["A–Z", "Z–A"], names: ["A to Z", "Z to A"] },
  { key: "date", label: "Date Added", short: ["Oldest", "Newest"], names: ["Oldest first", "Newest first"] },
  { key: "role", label: "Role", short: ["Owner", "Client"], names: ["Owner first", "Client first"] },
  { key: "approves", label: "Approves", short: ["On", "Off"], names: ["On first", "Off first"] },
  { key: "status", label: "Status", short: ["Active", "Invited"], names: ["Active first", "Active last"] },
];

interface Row {
  id: string;
  name: string;
  email: string;
  asset: string | null;
  teamRole: string | null;
  role: string; // as ROLE_LABELS, or Client
  rank: number;
  added: string | null;
  accepted: boolean;
  // Not for Owners and Admins, who are on everything without being added.
  person: ClientPerson | null;
}

// Client Settings → Team: the same list as Settings' Users (direct
// instruction, 29 Dec 2026; it was a panel of rows), for one client. The
// workspace's Owners and Admins are on every client, so they're here too;
// then its Users and its own people, each with their projects. Who's on
// which project changes straight away, by Owners and Admins.
export function ClientPeople({
  agencyId,
  agencyName,
  clientId,
  clientName,
  projects,
  canInvite,
  onInvite,
}: {
  agencyId: string;
  agencyName: string;
  clientId: string;
  clientName: string;
  // Its live projects: archived ones someone's on stay as they are.
  projects: { id: string; name: string }[];
  canInvite: boolean;
  onInvite: () => void;
}) {
  const { data: people, error, dataUpdatedAt } = useClientPeople(clientId, true);
  const { data: team } = useTeamMembers(agencyId);
  const setProjects = useSetPersonProjects();
  // A Client's right to approve on all this client's projects, new ones
  // too (phase234, decided directly 22 Dec 2026). A project that set its
  // own keeps it.
  const setApprover = useSetClientApprover(clientId);
  const actions = usePersonActions(agencyId, clientId);
  const [show, setShow] = useState<"all" | "team" | "client">("all");
  const [sort, setSort] = useState<ColumnSort<Key>>(USUAL);
  const [editing, setEditing] = useState<ClientPerson | null>(null);
  // The row whose type was just switched, for its "Saved" note.
  const [savedRow, setSavedRow] = useState<string | null>(null);
  const leaders = (team ?? []).filter((m) => seesAllClients(m.role) && m.accepted_at && !m.removed_at && m.user);
  const { data: photos } = useAvatarUrls([...(people ?? []).map((p) => p.avatarAssetId), ...leaders.map((m) => m.user!.avatar_asset_id)]);
  const liveIds = projects.map((p) => p.id);

  if (error) return <p className="autherr">{errorMessage(error, "Couldn't load who's on this client")}</p>;
  // Together, so the Owners and Admins don't show alone first.
  if (!people || !team) return <p className="sub">Frank is working…</p>;

  const all: Row[] = [
    ...leaders.map((m) => ({
      id: m.id,
      name: m.user!.name || m.user!.email,
      email: m.user!.email,
      asset: m.user!.avatar_asset_id,
      teamRole: m.user!.team_role,
      role: ROLE_LABELS[m.role] ?? m.role,
      rank: ROLE_ORDER.indexOf(m.role),
      added: addedAt(m),
      accepted: true,
      person: null,
    })),
    ...people.map((p) => ({
      id: p.membershipId,
      name: p.name,
      email: p.email,
      asset: p.avatarAssetId,
      teamRole: p.teamRole,
      role: p.kind === "client" ? "Client" : ROLE_LABELS.user,
      rank: p.kind === "client" ? ROLE_ORDER.length : ROLE_ORDER.indexOf("user"),
      added: p.addedAt,
      accepted: p.accepted,
      person: p,
    })),
  ];
  const isClient = (r: Row) => r.person?.kind === "client";
  const clientCount = all.filter(isClient).length;
  const SHOW = { all: `All (${all.length})`, team: `${agencyName} (${all.length - clientCount})`, client: `Client (${clientCount})` };
  // People level on a column: the team first, then by name.
  const level = all
    .filter((r) => show === "all" || isClient(r) === (show === "client"))
    .sort((a, b) => Number(isClient(a)) - Number(isClient(b)) || a.name.localeCompare(b.name));
  const rows = inOrder(level, sort, (r, key) => {
    switch (key) {
      case "name":
        return r.name;
      case "type":
        return teamRoleLabel(r.teamRole);
      case "email":
        return r.email;
      case "date":
        return r.added;
      case "role":
        return r.rank;
      case "approves":
        return isClient(r) ? (r.person!.approvesByDefault ? 0 : 1) : null;
      case "status":
        return r.accepted ? 0 : 1;
    }
  });
  const changed = show !== "all" || sort.key !== USUAL.key || sort.dir !== USUAL.dir;
  const head = (k: Key) => <SortHead k={k} label={SORTS.find((r) => r.key === k)!.label} sort={sort} onSort={setSort} />;

  // Their projects by name, each opening its table, as Users' clients.
  function projectsCell(p: ClientPerson | null) {
    if (!p) return <span className="none">All projects</span>;
    const on = projects.filter((g) => p.projectIds.includes(g.id));
    return (
      <>
        <div>
          {on.length === 0 ? (
            <span className="none">No projects</span>
          ) : (
            on.map((g, i) => (
              <span key={g.id}>
                {i > 0 && ", "}
                <Link className="clientlink" href={`/projects/${g.id}`}>
                  {g.name}
                </Link>
              </span>
            ))
          )}
        </div>
        {projects.length > 0 && (
          <button type="button" className="badd" onClick={() => setEditing(p)}>
            Edit Projects
          </button>
        )}
      </>
    );
  }

  return (
    <>
      <div className="secthead" style={{ marginTop: 16, alignItems: "center" }}>
        <PillMenu
          label={`Show ${SHOW[show]}`}
          className="sort sortbtn"
          items={(["all", "team", "client"] as const).map((k) => ({ key: k, text: SHOW[k] }))}
          value={show}
          onPick={(k) => setShow(k as typeof show)}
        >
          {SHOW[show]}
        </PillMenu>
        <div className="filters">
          {changed && (
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setShow("all");
                setSort(USUAL);
              }}
            >
              Reset
            </button>
          )}
          <SortBy sort={sort} usual={USUAL} onChange={setSort} rows={SORTS} />
          {canInvite && (
            <button type="button" className="btn sm" onClick={onInvite}>
              Add or Invite People
            </button>
          )}
        </div>
      </div>

      <div className="clients teamtbl">
        <div className="crow head" style={{ gridTemplateColumns: COLUMNS, columnGap: GAP }}>
          <div>{head("name")}</div>
          <div>{head("email")}</div>
          <div>Projects</div>
          <div>{head("date")}</div>
          <div>{head("role")}</div>
          <div>
            {head("approves")}
            <InfoTip about="Approves">
              <p>
                Lets a Client approve on all {clientName}&rsquo;s projects, new ones too. A project can set its own in Project Settings, People, where your team&rsquo;s
                is set.
              </p>
            </InfoTip>
          </div>
          <div>
            {head("status")}
            <InfoTip about="Status">
              <p>Every Client here can pick their name on review links to comment, account or not.</p>
            </InfoTip>
          </div>
        </div>
        {rows.map((r) => {
          const p = r.person;
          const note = p && inviteNote({ accepted_at: p.accepted ? "joined" : null, invite: p.invite }, dataUpdatedAt);
          return (
            <div className="crow" key={r.id} data-kind={isClient(r) ? "client" : "team"} style={{ gridTemplateColumns: COLUMNS, columnGap: GAP, cursor: "default" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <PersonAvatar
                  className="who"
                  style={{ width: 28, height: 28, fontSize: 11.2, background: avatarColour(r.name) }}
                  initials={initials(r.name, r.email)}
                  photoUrl={r.asset ? photos?.[r.asset] : null}
                  hasPhoto={!!r.asset}
                />
                <div style={{ minWidth: 0 }}>
                  <div className="nm">{r.name}</div>
                  {teamRoleLabel(r.teamRole) && <div className="teamrole">{teamRoleLabel(r.teamRole)}</div>}
                </div>
              </div>
              <div style={{ color: "var(--muted)", minWidth: 0, overflowWrap: "anywhere" }}>{r.email || "—"}</div>
              <div className="cp-projects">{projectsCell(p)}</div>
              <div style={{ color: "var(--muted)" }}>{addedOn({ invited_at: r.added, accepted_at: null })}</div>
              <div>
                {p ? (
                  <PersonTypeMenu
                    person={p}
                    disabled={actions.switching}
                    onSwitch={(to) =>
                      actions.switchType(p, to, () => {
                        setSavedRow(p.membershipId);
                        setTimeout(() => setSavedRow((x) => (x === p.membershipId ? null : x)), 2500);
                      })
                    }
                    extra={actions.inviteItems(p)}
                  />
                ) : (
                  <span className="tag blue">{r.role}</span>
                )}
                {savedRow === r.id && (
                  <span className="bsaved" role="status">
                    Saved
                  </span>
                )}
              </div>
              <div>
                {p && isClient(r) ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={p.approvesByDefault}
                    aria-label={`${p.name} can approve on all ${clientName}'s projects`}
                    title={p.approvesByDefault ? `${p.name} can approve on ${clientName}'s projects` : `${p.name} can comment but not approve`}
                    className="pr-switch"
                    disabled={setApprover.isPending}
                    onClick={() => setApprover.mutate({ membershipId: p.membershipId, canApprove: !p.approvesByDefault })}
                  >
                    <span />
                  </button>
                ) : (
                  <span className="none">—</span>
                )}
              </div>
              <div>
                {/* A Client is on the link's name list from their invite on
                    (phase45), so it's their account that's missing, not
                    their access (direct instruction). */}
                <span className={`tag ${r.accepted ? "green" : "grey"}`}>{r.accepted ? "Active" : isClient(r) ? "No account yet" : "Invited"}</span>
                {note && <div className={`invnote${note.late ? " late" : ""}`}>{note.text}</div>}
              </div>
            </div>
          );
        })}
      </div>
      {actions.outcome}
      {setApprover.error && <p className="autherr">{errorMessage(setApprover.error, "Couldn't change who can approve")}</p>}
      {editing && (
        <PersonProjectsModal
          name={editing.name}
          projects={projects}
          initial={editing.projectIds.filter((id) => liveIds.includes(id))}
          onSave={async (next) => {
            const from = editing.projectIds.filter((id) => liveIds.includes(id));
            await setProjects.mutateAsync({ membershipId: editing.membershipId, clientId, from, to: next });
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
