"use client";

import { use, useState } from "react";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { LogoRow } from "@/components/settings/LogoRow";
import { TextRow } from "@/components/settings/TextRow";
import { useClientDetail } from "@/hooks/use-client";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useSaveClientLogo } from "@/hooks/use-client-logo";
import { useUpdateClient } from "@/hooks/use-update-client";
import { useArchiveClient } from "@/hooks/use-archive-client";
import { useRouter } from "next/navigation";
import { DeletePermanentlyDialog } from "@/components/ui/DeletePermanentlyDialog";
import { seesAllClients } from "@/lib/roles";
import { initials } from "@/lib/initials";
import { errorMessage } from "@/lib/errors";

// Client Settings → Client Profile (About until 29 Dec 2026): each detail
// changed on its own row, as on Workspace Profile (direct instruction; it
// was behind Edit), by Owners and Admins (clients_details_admin_only), who
// also archive. A User reads it.
export default function ClientDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: client, isLoading, error } = useClientDetail(id);
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const isAdmin = !!me && !me.client_id && seesAllClients(me.role);
  const update = useUpdateClient();
  const saveLogo = useSaveClientLogo();
  const archive = useArchiveClient();
  // Owners and the Primary Owner delete an archived client for good (phase74).
  const isOwner = !!me && !me.client_id && (me.role === "owner" || me.role === "primary_owner");
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();

  return (
    <div className="pad" style={{ maxWidth: 1100 }}>
      <SettingsHead title="Client Profile" description="The client's logo, name, industry and description." />
      {isLoading && <p className="sub">Frank is working…</p>}
      {error && <p className="autherr">{errorMessage(error, "Couldn't load this client")}</p>}
      {client && agency && me && (
        <div className="panel">
          <LogoRow
            label="Client Logo"
            hint="On your clients list, and beside its people's comments when they have no photo of their own. PNG, JPG or WebP, shown round."
            assetId={client.logo_asset_id}
            canEdit={isAdmin}
            pending={saveLogo.isPending}
            error={saveLogo.error}
            onSave={(file) => saveLogo.mutate({ agencyId: agency.agencyId, clientId: id, file })}
            blank={initials(client.name, "?")}
          />
          <TextRow
            label="Client Name"
            hint="Shown across Frank and on review links"
            saved={client.name}
            canEdit={isAdmin}
            required
            onSave={(name) => update.mutateAsync({ clientId: id, name })}
          />
          <TextRow
            label="Industry"
            hint="What kind of business they are"
            saved={client.industry ?? ""}
            canEdit={isAdmin}
            placeholder="e.g. D2C beauty"
            onSave={(industry) => update.mutateAsync({ clientId: id, industry })}
          />
          <TextRow
            label="Description"
            hint="Who they are and what you do for them"
            saved={client.description ?? ""}
            canEdit={isAdmin}
            long
            maxLength={500}
            onSave={(description) => update.mutateAsync({ clientId: id, description })}
          />
        </div>
      )}
      {/* Not for the sample client (phase146): it's hidden or shown from its
          banner and Preferences, and never deleted. */}
      {client && isAdmin && !client.is_sample && (
        <section className="panel">
          <div className="panel-h">
            <b>{client.archived_at ? "Archived" : "Archive"}</b>
          </div>
          <div className="panel-b">
            <p className="sub" style={{ marginBottom: 10 }}>
              {client.archived_at
                ? "This client is archived: hidden from the clients list unless Archived is chosen."
                : "Archiving hides this client from the clients list. Nothing is deleted, and it can be unarchived."}
              {client.archived_at && isOwner && " As an Owner, you can also delete it for good."}
            </p>
            <button
              type="button"
              className="btn"
              disabled={archive.isPending}
              onClick={() => archive.mutate({ clientId: client.id, archived: !client.archived_at })}
            >
              {client.archived_at ? "Unarchive" : "Archive"}
            </button>
            {client.archived_at && isOwner && (
              <button type="button" className="btn danger" style={{ marginLeft: 8 }} onClick={() => setDeleting(true)}>
                Delete Permanently
              </button>
            )}
            {archive.error && <p className="autherr">{errorMessage(archive.error, "Couldn't change that")}</p>}
            {deleting && (
              <DeletePermanentlyDialog
                kind="client"
                id={client.id}
                name={client.name}
                onClose={() => setDeleting(false)}
                onDeleted={() => router.replace("/dashboard")}
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
