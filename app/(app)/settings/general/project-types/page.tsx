"use client";

import { SettingsHead } from "@/components/settings/SettingsHead";
import { ProjectTypesEditor } from "@/components/settings/ProjectTypesEditor";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { seesAllClients } from "@/lib/roles";

// Settings → General → Project Types (phase196, decided directly 6 Dec
// 2026): the types under each kind of project, and the columns a new
// project of each type starts with. Owners and Admins change them, each
// saved as it's made.
export default function ProjectTypesSettingsPage() {
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const canEdit = !!me && !me.client_id && seesAllClients(me.role);
  return (
    <div className="pad narrow">
      <SettingsHead
        title="Column Management"
        description="The types a new project can be, under Content Planner and Project, and the columns each starts with. A new project's columns can still be changed as it's made, and projects already made keep their own."
      />
      {me && !canEdit && <p className="note">Only Owners and Admins can change these.</p>}
      <ProjectTypesEditor agencyId={agency?.agencyId} canManage={canEdit} />
    </div>
  );
}
