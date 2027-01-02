"use client";

import { scaled } from "@/lib/display-size";
import { useProjectApprovalRights, useSetProjectApprover } from "@/hooks/use-approval-rights";
import { itemWord } from "@/lib/item-word";
import { useState } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { Modal } from "@/components/ui/Modal";
import { ProjectSlack } from "@/components/project/ProjectSlack";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { usePersonActions } from "@/components/team/PersonActions";
import { useUpdateProject } from "@/hooks/use-update-project";
import { useClientPeople, useSetProjectAccess } from "@/hooks/use-project-access";
import { PersonTypeMenu } from "@/components/clients/PersonTypeMenu";
import { useProject } from "@/hooks/use-project";
import { useSetPostTeamDefault } from "@/hooks/use-set-post-team-default";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import type { ProjectListRow } from "@/hooks/use-projects";
import { avatarColour } from "@/lib/avatar-colour";
import { initials } from "@/lib/initials";
import { errorMessage } from "@/lib/errors";
import { DeletePermanentlyDialog } from "@/components/ui/DeletePermanentlyDialog";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useProjectRoleParts, useSetProjectRole } from "@/hooks/use-project-roles";
import { ProjectCollections } from "./ProjectCollections";
import { useTeamMembers } from "@/hooks/use-team-members";
import { ROLE_LABELS, ROLE_ORDER, rolesICanInvite, seesAllClients } from "@/lib/roles";
import { SortHead, type ColumnSort } from "@/components/ui/SortHead";
import { InviteMemberModal } from "@/components/team/InviteMemberModal";


// A project at a glance (phase46), opened from its row's expand button: its
// details, how its posts are getting on, who's on it, and the row's other
// actions. Owners and Admins edit the details (saved together) and the
// people (straight away); a User sees both read-only (phase47).
export function ProjectProfileModal({
  project,
  clientId,
  clientName,
  isAdmin,
  agencyId,
  onMoveToFolder,
  onMoveToClient,
  onArchive,
  onClose,
  onDeleted = onClose,
}: {
  project: ProjectListRow;
  clientId: string;
  clientName: string;
  // Owners and Admins: they change the details (projects_details_admin_only)
  // and the people (project_access policies).
  isAdmin: boolean;
  agencyId: string;
  onMoveToFolder: () => void;
  onMoveToClient: () => void;
  onArchive: () => void;
  onClose: () => void;
  // Gone for good: by default, just closed.
  onDeleted?: () => void;
}) {
  const updateProject = useUpdateProject();
  // Owners and the Primary Owner delete a project for good, archived or not
  // (direct instruction, phase256; a client is still archived first).
  const { data: me } = useMyMembership(agencyId);
  const isOwner = !!me && !me.client_id && (me.role === "owner" || me.role === "primary_owner");
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [nameError, setNameError] = useState<string | null>(null);


  async function save() {
    if (!name.trim()) return setNameError("Give it a name first.");
    setNameError(null);
    await updateProject.mutateAsync({
      projectId: project.id,
      clientId,
      name,
      // Type isn't changed here (direct instruction), so it isn't sent:
      // a save never puts back what it was when the window opened. Nor
      // the Due Date, no longer shown here (direct instruction).
      description: description.trim() || null,
    });
    onClose();
  }

  return (
    <>
    <Modal
      hideCloseButton
      // "Client | Project Name Settings" (direct instruction), the rule
      // as in the project's own title.
      title={
        <>
          {clientName}
          <span className="h1sep sm"> — </span>
          {project.name} Settings
        </>
      }
      ariaLabel={`${clientName} — ${project.name} Settings`}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onMoveToFolder}>
            Move to Folder
          </button>
          {/* Owners and Admins only (phase95). */}
          {isAdmin && (
            <button type="button" className="btn" onClick={onMoveToClient}>
              Move to Client
            </button>
          )}
          {/* Owners and Admins only (phase94). */}
          {isAdmin && (
            <button type="button" className="btn" onClick={onArchive}>
              {project.archived_at ? "Unarchive" : "Archive"}
            </button>
          )}
          {isOwner && (
            <button type="button" className="btn danger" onClick={() => setDeleting(true)}>
              Delete Permanently
            </button>
          )}
          <span className="grow" />
          {isAdmin ? (
            <>
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={updateProject.isPending}
                onClick={() => save().catch(() => {})}
              >
                {updateProject.isPending ? "Saving…" : "Save"}
              </button>
            </>
          ) : (
            <button type="button" className="btn primary" onClick={onClose}>
              Done
            </button>
          )}
        </>
      }
    >
      {/* One column, a quarter narrower than the two-column layout it
          replaced (direct instruction), a line between its sections. */}
      <div className="profgrid single">
        <div>
          <div className="msection-h">Details</div>
          <p className="msection-d">
            {isAdmin
              ? "What this project is."
              : "What this project is. Owners and Admins change these."}
          </p>
          {isAdmin ? (
            <>
              {/* Project Name and Description (direct instruction: no
                  Delivery or Due Date). Type isn't changed here; it's
                  chosen when a project is made. */}
              <div className="field">
                <label htmlFor="ppName">Project Name</label>
                <input
                  id="ppName"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                />
                {nameError && <p className="autherr">{nameError}</p>}
              </div>
              <div className="field">
                <label htmlFor="ppDesc">
                  Description <span className="hint opt">(optional, {description.length}/1000)</span>
                </label>
                <textarea
                  id="ppDesc"
                  rows={4}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What this project covers, and anything the team should know"
                />
              </div>
              {updateProject.error && (
                <p className="autherr">{errorMessage(updateProject.error, "Couldn't save the project")}</p>
              )}
            </>
          ) : (
            <dl className="profdl">
              <dt>Description</dt>
              <dd className="profdesc">{project.description || "No description yet."}</dd>
            </dl>
          )}
        </div>

        {/* No Progress or Statuses here (decided directly, 6 Dec 2026): the
            table shows each post's stage, and statuses are the client's,
            in Client Settings. */}
        {/* Its Slack channel (phase154). */}
        <div>
          <ProjectSlack projectId={project.id} agencyId={agencyId} canManage={isAdmin} />
        </div>

        {/* The client's collections (phase262, direct instruction). */}
        <div>
          <ProjectCollections clientId={clientId} clientName={clientName} />
        </div>

        {/* Its own part, so its line above is spaced as the others are
            (direct instruction). */}
        <div>
          <ProjectPeople
            agencyId={agencyId}
            projectId={project.id}
            clientId={clientId}
            clientName={clientName}
            canManage={isAdmin}
          />
        </div>
      </div>
    </Modal>
    {deleting && (
      <DeletePermanentlyDialog
        kind="project"
        id={project.id}
        name={project.name}
        canArchive={!project.archived_at}
        onClose={() => setDeleting(false)}
        onDeleted={onDeleted}
      />
    )}
    </>
  );
}

function ProjectPeople({
  agencyId,
  projectId,
  clientId,
  clientName,
  canManage,
}: {
  agencyId: string;
  projectId: string;
  clientId: string;
  clientName: string;
  canManage: boolean;
}) {
  const { data: people, isPending, error } = useClientPeople(clientId, canManage);
  // Adding a teammate who isn't on this client yet, or inviting someone new
  // by email (direct instruction), with the same window as Client Settings
  // → People: a teammate gets the whole client, as there (decided directly).
  const { data: me } = useMyMembership(agencyId || undefined);
  const inviteRoles = rolesICanInvite(me);
  const [inviting, setInviting] = useState(false);
  // Owners and Admins are on every project without being added, so they're
  // listed too (direct instruction), first, and can't be taken off.
  const { data: team } = useTeamMembers(agencyId || undefined);
  const leaders = (team ?? []).filter((m) => seesAllClients(m.role) && m.accepted_at && !m.removed_at && m.user);
  const setAccess = useSetProjectAccess();
  const actions = usePersonActions(agencyId, clientId);
  // Ticked: on every new post's Team to start with (phase101, direct
  // instruction). Owners and Admins choose; the team, not clients.
  const { data: project } = useProject(projectId);
  const defaults = project?.default_team_user_ids ?? [];
  const setDefault = useSetPostTeamDefault(projectId);
  const postDefault = (userId: string, name: string) => (
    <input
      type="checkbox"
      aria-label={`Post default for ${name}`}
      title={`${name} on every new ${itemWord(project?.delivery).lower}'s Team`}
      checked={defaults.includes(userId)}
      disabled={!canManage || setDefault.isPending || !project}
      onChange={(e) => setDefault.mutate({ current: defaults, userId, on: e.target.checked })}
    />
  );
  // Who can approve here (phase232, decided directly 22 Dec 2026): a
  // switch each, on for the team to begin with. A client's people follow
  // their client-wide right (Client Settings → Team, phase234) until it's
  // switched here; then this project keeps its own, with Reset to go back.
  const { data: rights } = useProjectApprovalRights(projectId, true);
  const setApprover = useSetProjectApprover(projectId);
  const approves = (userId: string, name: string) => {
    const right = rights?.[userId];
    const on = right?.on ?? false;
    return (
      <div className="pt-appr">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={`${name} can approve`}
          title={on ? `${name} can approve concepts and posts here` : `${name} can't approve here`}
          className="pr-switch"
          disabled={!canManage || !rights || setApprover.isPending}
          onClick={() => setApprover.mutate({ userId, canApprove: !on })}
        >
          <span />
        </button>
        {right?.source === "client" && (
          <span className="pt-appr-from" title={`From ${clientName}'s Client Settings, for all its projects`}>
            From client
          </span>
        )}
        {right?.source === "project" &&
          (canManage ? (
            <button
              type="button"
              className="linkbtn pt-appr-from"
              aria-label={`Reset ${name}'s approval here`}
              title="Set on this project. Reset to follow the client setting, or the team's on."
              disabled={setApprover.isPending}
              onClick={() => setApprover.mutate({ userId, canApprove: null })}
            >
              Reset
            </button>
          ) : (
            <span className="pt-appr-from">Set here</span>
          ))}
      </div>
    );
  };
  const { data: photos } = useAvatarUrls([
    ...(people ?? []).map((p) => p.avatarAssetId),
    ...leaders.map((m) => m.user!.avatar_asset_id),
  ]);
  const on = (people ?? []).filter((p) => p.projectIds.includes(projectId));
  // By a heading pressed, else the most senior first, as they come.
  const [sort, setSort] = useState<ColumnSort<"name" | "role"> | null>(null);
  const inOrder = <T extends { name: string; rank: number }>(rows: T[]): T[] =>
    sort ? [...rows].sort((a, b) => (sort.dir === "asc" ? 1 : -1) * (sort.key === "name" ? a.name.localeCompare(b.name) : a.rank - b.rank) || a.name.localeCompare(b.name)) : rows;
  const off = (people ?? []).filter((p) => !p.projectIds.includes(projectId));
  // Invited goes after the name, on its line (direct instruction).
  const nameCell = (name: string, email: string, asset: string | null, invited = false) => (
    <div className="pt-name" role="cell">
      <PersonAvatar
        className="who"
        style={{ width: scaled(28), height: scaled(28), fontSize: scaled(11.2), background: avatarColour(name) }}
        initials={initials(name, email)}
        photoUrl={asset ? photos?.[asset] : null}
        hasPhoto={!!asset}
      />
      <div className="pp-t">
        <b>
          {name}
          {invited && <span className="tag grey">Invited</span>}
        </b>
        <span>{email}</span>
      </div>
    </div>
  );
  const shown = canManage && !isPending && !error;
  // Each person's role on the project (phase85), a column of its own now
  // (direct instruction): Lead, Content, Designer… The team's, not
  // clients'. Saved as each box is left.
  // Their role type shows until one's set here (phase205): in the box as
  // its placeholder, so typing over it sets this project's own.
  const { data: roleParts } = useProjectRoleParts(projectId);
  const roles = roleParts?.set;
  const setRole = useSetProjectRole(projectId);
  const projectRole = (userId: string, name: string) =>
    !canManage ? (
      <span className="pt-prole">{roles?.[userId] || roleParts?.types[userId] || "—"}</span>
    ) : (
      <input
        className="bin one pt-prole-in"
        // Keyed by the saved role, so a save elsewhere shows here.
        key={roles?.[userId] ?? ""}
        defaultValue={roles?.[userId] ?? ""}
        placeholder={roleParts?.types[userId] ?? "e.g. Designer"}
        maxLength={40}
        aria-label={`${name}'s project role`}
        onBlur={(e) => {
          const value = e.target.value.trim();
          if (value !== (roles?.[userId] ?? "")) setRole.mutate({ userId, role: value });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    );

  return (
    <>
      <div className="msection-h">People</div>
      {/* One line, the rest an i beside what it explains (direct
          instruction, 28 Dec 2026: it was a paragraph). */}
      <p className="msection-d">
        Everyone on this project
        <InfoTip about="who's on this project">
          <p>Owners and Admins are on every project.</p>
          <p>{canManage ? "Add Users and Clients from the list below, or Add or Invite People for someone who isn’t on this client yet." : "They choose who else is on it, and who can approve."}</p>
        </InfoTip>
      </p>
      {/* A table (direct instruction): its name, role (a dropdown for a User
          or Client, as everywhere people are listed), and Post Default. */}
      <div className="proftable" role="table" aria-label="People on this project">
        <div className="pt-row pt-head" role="row">
          <span role="columnheader"><SortHead k="name" label="Name" sort={sort} onSort={setSort} /></span>
          <span role="columnheader"><SortHead k="role" label="Workspace Role" sort={sort} onSort={setSort} /></span>
          <span role="columnheader">
            Project Role
            <InfoTip about="Project Role">
              <p>Shown after their name in the table&rsquo;s Team column.</p>
              {canManage && <p>It starts as their role type. Type another to use on this project, or clear it to go back.</p>}
            </InfoTip>
          </span>
          <span role="columnheader">
            {itemWord(project?.delivery).one} Default
            <InfoTip about={`${itemWord(project?.delivery).one} Default`}>
              <p>Ticked, they&rsquo;re on every new {itemWord(project?.delivery).lower}&rsquo;s Team.</p>
            </InfoTip>
          </span>
          <span role="columnheader">
            Approves
            <InfoTip about="Approves">
              <p>
                Who can approve concepts and {itemWord(project?.delivery).lower}s here. Your team can to begin with; a client&rsquo;s people follow Client Settings, Team.
              </p>
              {canManage && <p>Switch it to change it for this project only. Reset goes back.</p>}
            </InfoTip>
          </span>
          <span role="columnheader" aria-label="Remove" />
        </div>
        {inOrder([
          ...leaders.map((m) => ({ name: m.user!.name, rank: ROLE_ORDER.indexOf(m.role), m, p: null })),
          ...(shown ? on.map((p) => ({ name: p.name, rank: ROLE_ORDER.length + (p.kind === "client" ? 1 : 0), m: null, p })) : []),
        ]).map(({ m, p }) =>
          m ? (
            <div className="pt-row" role="row" key={m.id}>
              {nameCell(m.user!.name, m.user!.email, m.user!.avatar_asset_id)}
              <div className="pt-role" role="cell">
                <span className="tag blue">{ROLE_LABELS[m.role]}</span>
              </div>
              <div role="cell">{projectRole(m.user_id, m.user!.name)}</div>
              <div className="pt-def" role="cell">
                {postDefault(m.user_id, m.user!.name)}
              </div>
              <div className="pt-def" role="cell">
                {approves(m.user_id, m.user!.name)}
              </div>
              <div role="cell" />
            </div>
          ) : (
            <div className="pt-row" role="row" key={p.membershipId}>
              {nameCell(p.name, p.email, p.avatarAssetId, !p.accepted)}
              <div className="pt-role" role="cell">
                <PersonTypeMenu
                  person={p}
                  disabled={actions.switching}
                  onSwitch={(to) => actions.switchType(p, to)}
                  extra={actions.inviteItems(p)}
                />
              </div>
              <div role="cell">{p.kind === "user" && projectRole(p.userId, p.name)}</div>
              <div className="pt-def" role="cell">
                {p.kind === "user" && postDefault(p.userId, p.name)}
              </div>
              <div className="pt-def" role="cell">
                {p.userId && approves(p.userId, p.name)}
              </div>
              <div role="cell">
                <button
                  type="button"
                  className="brx"
                  title={`Take ${p.name} off this project`}
                  disabled={setAccess.isPending}
                  onClick={() =>
                    setAccess.mutate({
                      membershipId: p.membershipId,
                      projectId,
                      clientId,
                      on: false,
                    })
                  }
                >
                  <svg viewBox="0 0 24 24">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          ),
        )}
      </div>
      {canManage &&
        (isPending ? (
          <p className="msection-d">Frank is working…</p>
        ) : error ? (
          <p className="autherr">{errorMessage(error, "Couldn't load who's on this project")}</p>
        ) : (
          <>
            {on.length === 0 && <p className="msection-empty">No Users or Clients yet.</p>}
            {off.length > 0 ? (
              <select
                aria-label="Add someone to this project"
                value=""
                disabled={setAccess.isPending}
                onChange={(e) => {
                  if (e.target.value)
                    setAccess.mutate({
                      membershipId: e.target.value,
                      projectId,
                      clientId,
                      on: true,
                    });
                }}
              >
                <option value="">+ Add someone from {clientName}</option>
                {off.map((p) => (
                  <option key={p.membershipId} value={p.membershipId}>
                    {p.name} ({p.kind === "client" ? "Client" : "User"})
                  </option>
                ))}
              </select>
            ) : (
              (people ?? []).length === 0 && (
                <p className="msection-d">
                  No one on {clientName} yet.{inviteRoles.length > 0 ? " Add or Invite People to add someone." : ""}
                </p>
              )
            )}
            {inviteRoles.length > 0 && (
              <button type="button" className="btn sm pt-invite" onClick={() => setInviting(true)}>
                Add or Invite People
              </button>
            )}
            {actions.outcome}
            {setRole.isSuccess && !setRole.isPending && (
              <p className="msection-d" role="status">
                Saved.
              </p>
            )}
            {setRole.error && <p className="autherr">{errorMessage(setRole.error, "Couldn't save the role")}</p>}
            {setApprover.error && <p className="autherr">{errorMessage(setApprover.error, "Couldn't change who can approve")}</p>}
            {setAccess.error && (
              <p className="autherr">{errorMessage(setAccess.error, "Couldn't change who's on this project")}</p>
            )}
          </>
        ))}
      {inviting && (
        <InviteMemberModal
          agencyId={agencyId}
          roles={inviteRoles}
          presetClientId={clientId}
          inProject
          onClose={() => setInviting(false)}
          onSent={() => {}}
        />
      )}
    </>
  );
}

