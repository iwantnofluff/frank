"use client";

import { use, useState } from "react";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { ClientPeople } from "@/components/clients/ClientPeople";
import { InviteMemberModal } from "@/components/team/InviteMemberModal";
import { useClientDetail } from "@/hooks/use-client";
import { useProjects } from "@/hooks/use-projects";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { rolesICanInvite, seesAllClients } from "@/lib/roles";

// Client Settings → Team (People until 29 Dec 2026; direct instruction: the Client Profile window's
// People): the client's Users and Clients and which of its live projects
// each is on, changed straight away by Owners and Admins, plus adding Users
// already on the team or inviting someone new, as from a project's Settings
// (direct instruction).
export default function ClientPeoplePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: client } = useClientDetail(id);
  const { data: projects } = useProjects(id);
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const isAdmin = !!me && !me.client_id && seesAllClients(me.role);
  const inviteRoles = rolesICanInvite(me);
  const [inviting, setInviting] = useState(false);
  const live = (projects ?? []).filter((p) => !p.archived_at);

  return (
    <div className="pad">
      <SettingsHead
        title={client ? `${client.name} Team Members` : "Team"}
        description={client && agency ? `Everyone with access to ${client.name}: ${agency.name}'s team and the client's own people.` : ""}
      />
      {agency && client && me && projects && (
        isAdmin ? (
          <ClientPeople
            agencyId={agency.agencyId}
            agencyName={agency.name}
            clientId={id}
            clientName={client.name}
            projects={live}
            canInvite={inviteRoles.length > 0}
            onInvite={() => setInviting(true)}
          />
        ) : (
          <div className="empty">
            <b>Only Owners and Admins can see who&rsquo;s on each project</b>
          </div>
        )
      )}
      {inviting && agency && (
        <InviteMemberModal
          agencyId={agency.agencyId}
          roles={inviteRoles}
          presetClientId={id}
          onClose={() => setInviting(false)}
          onSent={() => {}}
        />
      )}
    </div>
  );
}
