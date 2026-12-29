"use client";

import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useAgencySettings } from "@/hooks/use-agency-settings";
import { seesAllClients } from "@/lib/roles";
import { BrandForm } from "@/components/settings/BrandForm";
import { SettingsHead } from "@/components/settings/SettingsHead";
import Link from "next/link";
import { brandingAllowed } from "@/lib/plans";

// Settings → General → Customisation: the workspace's colours. A section of
// its own, with the logo, until 29 Dec 2026 (direct instruction).
export default function CustomisationPage() {
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const { data: settings, isLoading } = useAgencySettings(agency?.agencyId);
  // Logo and colours are Growth and up (the spec's white-label row;
  // phase41).
  const locked = !!agency && !brandingAllowed(agency.plan);
  const canEdit = me?.client_id === null && seesAllClients(me?.role) && !locked;
  return (
    <div className="pad" style={{ maxWidth: 1100 }}>
      <SettingsHead
        title="Customisation"
        description="Pick a ready-made look or set each colour yourself. Changes preview across the app until you save."
      />
      {locked && (
        <div className="note">
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 16v-5M12 8h.01" />
          </svg>
          <div>
            Your colours show to your team and clients on Growth and up. On your plan, Frank&rsquo;s own look is
            used; anything already saved here comes back when you move up. <Link href="/settings/billing/plans">See the plans</Link>
          </div>
        </div>
      )}
      {agency && !isLoading && (
        <BrandForm agencyId={agency.agencyId} settings={settings ?? null} canEdit={canEdit} locked={locked} />
      )}
    </div>
  );
}
