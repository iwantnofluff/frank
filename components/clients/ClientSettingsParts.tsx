"use client";

import { InfoTip } from "@/components/ui/InfoTip";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { Fragment, useState } from "react";
import Link from "next/link";
import { usePersonActions } from "@/components/team/PersonActions";
import { PersonTypeMenu } from "@/components/clients/PersonTypeMenu";
import { PersonProjectsModal } from "@/components/clients/PersonProjectsModal";
import { useClientPeople, useSetPersonProjects, type ClientPerson } from "@/hooks/use-project-access";
import { useSetClientApprover } from "@/hooks/use-approval-rights";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { useUpdateClient } from "@/hooks/use-update-client";
import { useSaveClientLogo } from "@/hooks/use-client-logo";
import { ClientDetailsFields, ClientLogoCropper, useClientDraft } from "@/components/clients/ClientDetailsFields";
import type { ClientRow } from "@/hooks/use-clients";
import { avatarColour } from "@/lib/avatar-colour";
import { initials } from "@/lib/initials";
import { errorMessage } from "@/lib/errors";

// A client's People and its details editor (phase46, phase48), shared by
// Client Settings' People and Client Details pages (direct instruction:
// they replace the Client Profile window). Who's on which project changes
// straight away; Owners and Admins edit the details in place.
export function ClientPeople({
  agencyId,
  clientId,
  clientName,
  groups,
  canManage,
  canInvite,
  onInvite,
}: {
  agencyId: string;
  clientId: string;
  clientName: string;
  groups: { name: string; projects: { id: string; name: string }[] }[];
  canManage: boolean;
  canInvite: boolean;
  onInvite: () => void;
}) {
  const { data: people, isPending, error } = useClientPeople(clientId, canManage);
  const setProjects = useSetPersonProjects();
  // A Client's right to approve on all this client's projects, new ones
  // too (phase234, decided directly 22 Dec 2026). A project that set its
  // own keeps it.
  const setApprover = useSetClientApprover(clientId);
  const { data: photos } = useAvatarUrls((people ?? []).map((p) => p.avatarAssetId));
  const liveIds = groups[0].projects.map((p) => p.id);
  const actions = usePersonActions(agencyId, clientId);
  const [editing, setEditing] = useState<ClientPerson | null>(null);
  // The row whose type was just switched, for its "Saved" note.
  const [savedRow, setSavedRow] = useState<string | null>(null);

  // Only live projects are offered; archived ones they're on stay as they are.
  async function change(p: ClientPerson, next: string[]) {
    const from = p.projectIds.filter((id) => liveIds.includes(id));
    await setProjects.mutateAsync({ membershipId: p.membershipId, clientId, from, to: next });
  }

  // Their projects, in words (direct instruction: shown, not hidden behind
  // a dropdown), always by name, even when they're on every one. Each opens
  // its table; a thin rule between them, not commas.
  function projectsText(p: ClientPerson) {
    const on = groups[0].projects.filter((g) => p.projectIds.includes(g.id));
    if (!on.length) return "No projects";
    return (
      <span className="pp-projlist">
        {on.map((g, i) => (
          <Fragment key={g.id}>
            {i > 0 && <span className="pp-sep" aria-hidden="true" />}
            <Link href={`/projects/${g.id}`}>{g.name}</Link>
          </Fragment>
        ))}
      </span>
    );
  }

  return (
    <>
      <div className="msection-h">People</div>
      <p className="msection-d">
        {/* One line, the rest behind an i, as Project Settings' People. */}
        {canManage ? (
          <>
            Users and Clients on {clientName}, and their projects
            <InfoTip about={`who's on ${clientName}`}>
              <p>Owners and Admins see everything, so they aren&rsquo;t listed.</p>
              <p>Every Client here can pick their name on review links to comment, account or not.</p>
              <p>Approves lets a Client approve on all {clientName}&rsquo;s projects, new ones too. A project can set its own in Project Settings, People.</p>
            </InfoTip>
          </>
        ) : (
          "Owners and Admins choose who's on each project."
        )}
      </p>
      {canManage &&
        (isPending ? (
          <p className="msection-d">Frank is working…</p>
        ) : error ? (
          <p className="autherr">{errorMessage(error, "Couldn't load who's on this client")}</p>
        ) : (
          <>
            {(people ?? []).length === 0 && <p className="msection-empty">No Users or Clients yet.</p>}
            <div className="proflist">
              {(people ?? []).map((p) => {
                return (
                  <div className="profperson stack" key={p.membershipId}>
                    <div className="pp-top">
                      <PersonAvatar
                        className="who"
                        style={{ width: 28, height: 28, fontSize: 11.2, background: avatarColour(p.name) }}
                        initials={initials(p.name, p.email)}
                        photoUrl={p.avatarAssetId ? photos?.[p.avatarAssetId] : null}
                    hasPhoto={!!p.avatarAssetId}
                      />
                      <div className="pp-t">
                        <b>{p.name}</b>
                        <span>{p.email}</span>
                        {liveIds.length > 0 && (
                          <span className="pp-projs">
                            {projectsText(p)}
                            <button type="button" className="badd" onClick={() => setEditing(p)}>
                              Edit Projects
                            </button>
                          </span>
                        )}
                      </div>
                      {/* A Client is on the link's name list from their invite
                          on (phase45), so it's their account that's missing,
                          not their access (direct instruction). */}
                      {!p.accepted && <span className="tag grey">{p.kind === "client" ? "No account yet" : "Invited"}</span>}
                      {savedRow === p.membershipId && (
                        <span className="bsaved" role="status">
                          Saved
                        </span>
                      )}
                      {p.kind === "client" && (
                        <span className="pp-appr">
                          Approves
                          <button
                            type="button"
                            role="switch"
                            aria-checked={p.approvesByDefault}
                            aria-label={`${p.name} can approve on all ${clientName}'s projects`}
                            title={
                              p.approvesByDefault
                                ? `${p.name} can approve on ${clientName}'s projects`
                                : `${p.name} can comment but not approve`
                            }
                            className="pr-switch"
                            disabled={setApprover.isPending}
                            onClick={() => setApprover.mutate({ membershipId: p.membershipId, canApprove: !p.approvesByDefault })}
                          >
                            <span />
                          </button>
                        </span>
                      )}
                      <PersonTypeMenu
                        person={p}
                        disabled={actions.switching}
                        onSwitch={(to) =>
                          actions.switchType(p, to, () => {
                            setSavedRow(p.membershipId);
                            setTimeout(() => setSavedRow((r) => (r === p.membershipId ? null : r)), 2500);
                          })
                        }
                        extra={actions.inviteItems(p)}
                      />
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
                projects={groups[0].projects}
                initial={editing.projectIds.filter((id) => liveIds.includes(id))}
                onSave={(next) => change(editing, next)}
                onClose={() => setEditing(null)}
              />
            )}
          </>
        ))}
      {canInvite && (
        <button type="button" className="badd" onClick={onInvite}>
          + Add or Invite People
        </button>
      )}
    </>
  );
}

// The details as fields, saved in place.
export function ClientDetailsEditor({
  agencyId,
  client,
  onDone,
}: {
  agencyId: string;
  client: ClientRow;
  onDone: () => void;
}) {
  const draft = useClientDraft({
    name: client.name,
    industry: client.industry,
    description: client.description,
    logoAssetId: client.logo_asset_id,
  });
  const updateClient = useUpdateClient();
  const saveLogo = useSaveClientLogo();
  const pending = updateClient.isPending || saveLogo.isPending;
  const error = updateClient.error ?? saveLogo.error;

  async function save() {
    if (!draft.name.trim()) return draft.setNameError("Give the client a name.");
    await updateClient.mutateAsync({
      clientId: client.id,
      name: draft.name,
      industry: draft.industry,
      description: draft.description,
    });
    if (draft.logoFile) await saveLogo.mutateAsync({ agencyId, clientId: client.id, file: draft.logoFile });
    else if (draft.logoRemoved) await saveLogo.mutateAsync({ agencyId, clientId: client.id, file: null });
    onDone();
  }

  return (
    <div className="enter">
      <ClientDetailsFields draft={draft} />
      {error && <p className="autherr">{errorMessage(error, "Couldn't save the client")}</p>}
      <div className="profactions">
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
        <button type="button" className="btn primary" disabled={pending} onClick={() => save().catch(() => {})}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      <ClientLogoCropper draft={draft} />
    </div>
  );
}
