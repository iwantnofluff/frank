"use client";

import Link from "next/link";
import { LogoRow } from "@/components/settings/LogoRow";
import { useAgencySettings } from "@/hooks/use-agency-settings";
import { useSetAgencyLogo } from "@/hooks/use-agency-logo";

// The workspace's logo, a row of Workspace Profile (its own page until
// 29 Dec 2026). On a plan without branding (phase41) it can't be changed,
// and the row says so.
export function WorkspaceLogo({ agencyId, canEdit, branded }: { agencyId: string; canEdit: boolean; branded: boolean }) {
  const { data: settings, isPending } = useAgencySettings(agencyId);
  const setLogo = useSetAgencyLogo(agencyId);
  return (
    <LogoRow
      label="Workspace Logo"
      hint={
        branded ? (
          "At the top of Frank, and on the review links your clients open. PNG, JPG or WebP, shown round."
        ) : (
          <>
            Your logo shows on Growth and up.{" "}
            <Link className="inlink" href="/settings/billing/plans">
              See the plans
            </Link>
          </>
        )
      }
      assetId={settings?.logo_asset_id ?? null}
      loading={isPending}
      canEdit={canEdit && branded}
      pending={setLogo.isPending}
      error={setLogo.error}
      onSave={(file) => setLogo.mutate(file)}
    />
  );
}
