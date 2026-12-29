"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useAgencySettings } from "@/hooks/use-agency-settings";
import { useSetAgencyLogo } from "@/hooks/use-agency-logo";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { PhotoCropModal } from "@/components/profile/PhotoCropModal";
import { errorMessage } from "@/lib/errors";
import { AVATAR_TYPES, validateAvatarSource } from "@/lib/upload-avatar";

// The workspace's logo, a row of Workspace Profile (its own page until
// 29 Dec 2026). It saves as soon as it's cropped. On a plan without
// branding (phase41) it can't be changed, and the row says so.
export function WorkspaceLogo({ agencyId, canEdit, branded }: { agencyId: string; canEdit: boolean; branded: boolean }) {
  const { data: settings, isPending } = useAgencySettings(agencyId);
  const { data: logoUrls } = useAvatarUrls([settings?.logo_asset_id]);
  const setLogo = useSetAgencyLogo(agencyId);
  const input = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const has = !!settings?.logo_asset_id;
  const url = settings?.logo_asset_id ? logoUrls?.[settings.logo_asset_id] : undefined;
  const can = canEdit && branded && !isPending;

  return (
    <div className="logo-up">
      <button
        type="button"
        className={url ? "logo-box has" : "logo-box"}
        aria-label="Upload workspace logo"
        disabled={!can || setLogo.isPending}
        onClick={() => input.current?.click()}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
          <img src={url} alt="" />
        ) : (
          // Blank while one's on its way, not the empty box's arrow.
          !isPending &&
          !has && (
            <svg viewBox="0 0 24 24">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="M7 10l5-5 5 5" />
              <path d="M12 5v13" />
            </svg>
          )
        )}
      </button>
      <span className="sl">
        <b>Workspace Logo</b>
        {branded ? (
          <span>At the top of Frank, and on the review links your clients open. PNG, JPG or WebP, shown round.</span>
        ) : (
          <span>
            Your logo shows on Growth and up. <Link className="inlink" href="/settings/billing/plans">See the plans</Link>
          </span>
        )}
        {(problem || setLogo.error) && <span className="autherr">{problem ?? errorMessage(setLogo.error, "Couldn't update the logo")}</span>}
      </span>
      {can && (
        <button type="button" className="btn sm" disabled={setLogo.isPending} onClick={() => (has ? setLogo.mutate(null) : input.current?.click())}>
          {setLogo.isPending ? "Saving…" : has ? "Remove" : "Upload"}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={AVATAR_TYPES.join(",")}
        aria-label="Workspace logo file"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const bad = validateAvatarSource(file);
          setProblem(bad);
          if (!bad) setCropping(file);
        }}
      />
      {cropping && (
        <PhotoCropModal
          file={cropping}
          detectFaces={false}
          title="Position the workspace logo"
          onCancel={() => setCropping(null)}
          onConfirm={(cropped) => {
            setCropping(null);
            setLogo.mutate(cropped);
          }}
        />
      )}
    </div>
  );
}
