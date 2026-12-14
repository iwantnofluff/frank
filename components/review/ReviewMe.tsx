"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useReviewViewer } from "@/hooks/use-review-viewer";
import { forgetSignedUrls, useAvatarUrls } from "@/hooks/use-avatar-urls";

// Who's signed in, on a review link (direct instruction, 14 Dec 2026:
// nothing said so): their picture, or initials, beside Help at the top
// right. Clicking it says who they are and for whom, with the post in
// Frank and Sign out. Nothing for a guest.
export function ReviewMe({ agencyName, clientName, postId }: { agencyName: string | null; clientName: string | null; postId: string | null }) {
  const { data: viewer } = useReviewViewer();
  const { data: urls } = useAvatarUrls([viewer?.avatarAssetId]);
  const photo = viewer?.avatarAssetId ? urls?.[viewer.avatarAssetId] : null;
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", away);
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  if (!viewer?.signedIn) return null;
  const name = viewer.name ?? viewer.email ?? "You";
  // For whom: the agency for its team, the client for the client's people.
  const org = viewer.isTeam ? agencyName : clientName;
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function signOut() {
    setLeaving(true);
    await createClient().auth.signOut();
    forgetSignedUrls();
    // Nothing from this session for whoever opens the link next; the link
    // itself stays open, as a guest's.
    queryClient.clear();
    window.location.reload();
  }

  return (
    <div className="rv-me" ref={box}>
      <button
        type="button"
        className="rv-me-btn"
        aria-label={`Signed in as ${name}`}
        title={`Signed in as ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
          <img src={photo} alt="" />
        ) : viewer.avatarAssetId && !urls ? null : (
          initials
        )}
      </button>
      {open && (
        <div className="rv-me-menu" role="menu" aria-label="Your account">
          <div className="rv-me-who">
            <span>Signed in as</span>
            <b>{name}</b>
            {org && <span>{org}</span>}
          </div>
          {postId && (
            <a className="rv-me-item" role="menuitem" href={`/creatives/${postId}`}>
              Open in Frank
            </a>
          )}
          <button type="button" className="rv-me-item" role="menuitem" disabled={leaving} onClick={signOut}>
            {leaving ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
