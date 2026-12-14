"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useReviewViewer } from "@/hooks/use-review-viewer";
import { forgetSignedUrls, useAvatarUrls } from "@/hooks/use-avatar-urls";

// Who's looking, in a bar along the top of a review link (direct
// instruction, 14 Dec 2026: a picture by the logos didn't work). Signed
// in: just their picture or initials at the right, opening a menu with
// their name and whose they are, Open in Frank (the post shown) and Sign
// out (direct instruction, 15 Dec 2026: no need to spell it all out). A
// guest: a plain person and Sign in, back to this link after.
export function ReviewBar({ agencyName, clientName, postId }: { agencyName: string | null; clientName: string | null; postId: string | null }) {
  const { data: viewer, isPending } = useReviewViewer();
  const { data: urls } = useAvatarUrls([viewer?.avatarAssetId]);
  const photo = viewer?.avatarAssetId ? urls?.[viewer.avatarAssetId] : null;
  const [leaving, setLeaving] = useState(false);
  const [open, setOpen] = useState(false);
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

  // Nothing until it's known which, so it never flips from guest to you.
  if (isPending || !viewer) return <div className="rv-bar" aria-hidden="true" />;

  if (!viewer.signedIn) {
    const back = typeof window === "undefined" ? "/" : window.location.pathname;
    return (
      <div className="rv-bar">
        <a className="rv-bar-in" href={`/login?redirect_to=${encodeURIComponent(back)}`}>
          <span className="rv-bar-av guest" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          Sign in
        </a>
      </div>
    );
  }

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
    <div className="rv-bar">
      <div className="rv-bar-me" ref={box}>
        <button
          type="button"
          className="rv-bar-av"
          aria-label={`Your account: ${name}`}
          title={name}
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
          <div className="rv-bar-menu" role="menu" aria-label="Your account">
            <div className="rv-bar-who">
              <b>{name}</b>
              {org && <span>{org}</span>}
            </div>
            {postId && (
              <a className="rv-bar-item" role="menuitem" href={`/creatives/${postId}`}>
                Open in Frank
              </a>
            )}
            <button type="button" className="rv-bar-item" role="menuitem" disabled={leaving} onClick={signOut}>
              {leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
