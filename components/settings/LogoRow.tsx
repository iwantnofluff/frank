"use client";

import { useRef, useState, type ReactNode } from "react";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { PhotoCropModal } from "@/components/profile/PhotoCropModal";
import { errorMessage } from "@/lib/errors";
import { AVATAR_TYPES, validateAvatarSource } from "@/lib/upload-avatar";

// A logo's row on Workspace Profile and Client Profile: chosen, cropped and
// saved straight away.
export function LogoRow({
  label,
  hint,
  assetId,
  loading = false,
  canEdit,
  pending,
  error,
  onSave,
  blank,
}: {
  // "Workspace Logo"
  label: string;
  hint: ReactNode;
  assetId: string | null;
  loading?: boolean;
  canEdit: boolean;
  pending: boolean;
  error: unknown;
  // The cropped picture, or null to take the logo away.
  onSave: (file: File | null) => void;
  // In place of the upload arrow, for someone who can't add one.
  blank?: ReactNode;
}) {
  const { data: logoUrls } = useAvatarUrls([assetId]);
  const input = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const has = !!assetId;
  const url = assetId ? logoUrls?.[assetId] : undefined;
  const can = canEdit && !loading;
  const name = label.toLowerCase();

  return (
    <div className="logo-up">
      <button
        type="button"
        className={url ? "logo-box has" : "logo-box"}
        aria-label={`Upload ${name}`}
        disabled={!can || pending}
        onClick={() => input.current?.click()}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
          <img src={url} alt="" />
        ) : (
          // Blank while one's on its way, not the empty box's arrow.
          !loading &&
          !has &&
          ((!canEdit && blank) || (
            <svg viewBox="0 0 24 24">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="M7 10l5-5 5 5" />
              <path d="M12 5v13" />
            </svg>
          ))
        )}
      </button>
      <span className="sl">
        <b>{label}</b>
        <span>{hint}</span>
        {(problem || !!error) && <span className="autherr">{problem ?? errorMessage(error, "Couldn't update the logo")}</span>}
      </span>
      {can && (
        <button type="button" className="btn sm" disabled={pending} onClick={() => (has ? onSave(null) : input.current?.click())}>
          {pending ? "Saving…" : has ? "Remove" : "Upload"}
        </button>
      )}
      {can && (
        <input
          ref={input}
          type="file"
          accept={AVATAR_TYPES.join(",")}
          aria-label={`${label} file`}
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
      )}
      {cropping && (
        <PhotoCropModal
          file={cropping}
          detectFaces={false}
          title={`Position the ${name}`}
          onCancel={() => setCropping(null)}
          onConfirm={(cropped) => {
            setCropping(null);
            onSave(cropped);
          }}
        />
      )}
    </div>
  );
}
