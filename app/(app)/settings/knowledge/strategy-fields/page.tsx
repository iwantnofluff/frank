"use client";

import { SettingsHead } from "@/components/settings/SettingsHead";
import { StrategyFieldsEditor } from "@/components/settings/StrategyFieldsEditor";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { seesAllClients } from "@/lib/roles";

// Settings → Knowledge → Strategy Fields (phase197, decided directly 7 Dec
// 2026): fields of the workspace's own on every client's monthly Strategy,
// after Objective to Notes, which Frank follows as it does those. Owners
// and Admins change them, each saved as it's made.
export default function StrategyFieldsSettingsPage() {
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const canEdit = !!me && !me.client_id && seesAllClients(me.role);
  return (
    <div className="pad narrow">
      <SettingsHead
        title="Strategy Fields"
        description="What every client's monthly Strategy asks for. Fields you add here come after the six every month has, on every client, and Frank follows them when drafting, as it does the rest."
      />
      {me && !canEdit && <p className="note">Only Owners and Admins can change these.</p>}
      <StrategyFieldsEditor agencyId={agency?.agencyId} canManage={canEdit} />
    </div>
  );
}
