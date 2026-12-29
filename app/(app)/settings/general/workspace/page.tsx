"use client";

import { useState } from "react";
import Link from "next/link";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useSaveBranding } from "@/hooks/use-save-branding";
import { useChangeAddress } from "@/hooks/use-agency-address";
import { WorkspaceLogo } from "@/components/settings/WorkspaceLogo";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { brandingAllowed, customAddressAllowed } from "@/lib/plans";
import { errorMessage } from "@/lib/errors";
import { isOwnerOrAbove, seesAllClients } from "@/lib/roles";
import { hostWithSubdomain, tenantFromHost } from "@/lib/tenant";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "beingfrank.app";

// The workspace's logo, name and address, one page since 29 Dec 2026 (direct
// instruction; they were three), each saved on its own as different people
// may change them.
//
// The agency's own address (phase36). Decided directly (phase41): an Owner
// changes it here, on Agency or Enterprise (the spec's custom subdomain
// row); everyone else sees it. The old address keeps working, redirecting
// to the new one.
export default function WorkspaceProfilePage() {
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const change = useChangeAddress(agency?.agencyId);
  const [copied, setCopied] = useState(false);
  // null until edited: the box shows the current address.
  const [edited, setDraft] = useState<string | null>(null);
  const draft = edited ?? agency?.subdomain ?? "";
  const [confirming, setConfirming] = useState(false);

  const url = agency?.subdomain ? `https://${agency.subdomain}.${ROOT}` : null;
  const planAllows = customAddressAllowed(agency?.plan);
  const canEdit = me?.client_id === null && seesAllClients(me?.role);
  const canChange = planAllows && me?.client_id === null && isOwnerOrAbove(me?.role);
  const dirty = draft !== "" && draft !== agency?.subdomain;

  async function save() {
    const result = await change.mutateAsync(draft).catch(() => null);
    if (!result) return;
    setConfirming(false);
    // On the agency's own address, go to the new one (sessions belong to an
    // address, so it asks to sign in there).
    const tenant = tenantFromHost(window.location.host);
    if (tenant.kind === "agency" && result.previous) {
      const host = hostWithSubdomain(window.location.host, result.previous, result.subdomain);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- another host, not an internal page
      window.location.href = `${window.location.protocol}//${host}${window.location.pathname}`;
    }
  }

  return (
    <div className="pad" style={{ maxWidth: 1100 }}>
      <SettingsHead title="Workspace Profile" description="Your workspace's logo and name, and where your team and your clients sign in to it." />
      <div className="panel">
        {agency && me && (
          <>
            <WorkspaceLogo agencyId={agency.agencyId} canEdit={canEdit} branded={brandingAllowed(agency.plan)} />
            <NameRow key={agency.agencyId} agencyId={agency.agencyId} saved={agency.name} canEdit={canEdit} />
          </>
        )}
        {canChange ? (
          <div className="srow">
            <span className="sl">
              <b>Workspace URL</b>
              <span>Lower-case letters, numbers and hyphens</span>
            </span>
            <span className="subfield">
              <input
                id="acctSub"
                className="bin one"
                aria-label="Address"
                value={draft}
                onChange={(e) => setDraft(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              />
              <span>.{ROOT}</span>
            </span>
            <button type="button" className="btn primary sm" disabled={!dirty} onClick={() => setConfirming(true)}>
              Change
            </button>
          </div>
        ) : (
          <div className="srow">
            <span className="sl">
              <b>Workspace URL</b>
              <span>Invites and review links use this address</span>
            </span>
            <b className="srow-val">{url ? url.replace("https://", "") : "No address yet"}</b>
            {url && (
              <button
                type="button"
                className="btn sm copybtn"
                onClick={async () => {
                  await navigator.clipboard.writeText(url).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        )}
      </div>
      {!planAllows ? (
        <p className="sub">
          Choosing your own address comes with the Agency plan. <Link href="/settings/billing/plans">See the plans</Link>
        </p>
      ) : (
        !canChange && <p className="sub">Only an Owner or the Primary Owner can change the address.</p>
      )}

      {confirming && (
        <ConfirmDialog
          tone="primary"
          title="Change your address?"
          message={`${agency?.name} moves to ${draft}.${ROOT}. Links already sent with ${agency?.subdomain}.${ROOT} keep working and lead to the new address, but everyone signs in again there.`}
          confirmLabel="Change Address"
          pendingLabel="Changing…"
          isPending={change.isPending}
          error={change.error}
          errorFallback="Couldn't change the address"
          onConfirm={save}
          onClose={() => {
            setConfirming(false);
            change.reset();
          }}
        />
      )}
    </div>
  );
}

function NameRow({ agencyId, saved, canEdit }: { agencyId: string; saved: string; canEdit: boolean }) {
  const [name, setName] = useState(saved);
  const save = useSaveBranding(agencyId);
  const dirty = name.trim() !== "" && name.trim() !== saved;
  return (
    <div className="srow">
      <span className="sl">
        <b>Workspace Name</b>
        <span>Shown across Frank and to your clients</span>
        {save.error && <span className="autherr">{errorMessage(save.error, "Couldn't save")}</span>}
      </span>
      {/* Plain text for anyone who can't change it (direct instruction: a
          disabled box still read as editable to a User). */}
      {!canEdit ? (
        <b className="srow-val">{saved}</b>
      ) : (
        <>
          {save.isSuccess && !dirty && (
            <span className="sub" role="status" style={{ margin: 0 }}>
              Saved
            </span>
          )}
          <input
            className="bin one"
            aria-label="Workspace name"
            style={{ width: 290 }}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              save.reset();
            }}
          />
          <button type="button" className="btn primary sm" aria-label="Save workspace name" disabled={!dirty || save.isPending} onClick={() => save.mutate({ agencyName: name })}>
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </>
      )}
    </div>
  );
}
