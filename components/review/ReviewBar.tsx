"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useReviewViewer } from "@/hooks/use-review-viewer";
import { forgetSignedUrls, useAvatarUrls } from "@/hooks/use-avatar-urls";
import { BRAND } from "@/lib/brand";
import { GatedLink } from "./GatedLink";
import { LinkHelp } from "./LinkHelp";
import { Round } from "./ReviewBrandHeader";

// A review link's header, as the app's own but white (direct instruction,
// 15 Dec 2026): Frank's logo and the agency's (its branding, phase41), then
// where this is, the client after its logo, then the project (opening them
// in Frank for anyone who can), then
// Help and who's looking at the right. Signed in: their picture or
// initials, opening a menu with their name and whose they are, Open in
// Frank (the post shown) and Sign out. A guest: a plain person and Sign in,
// back to this link after.
export function ReviewBar({
  agencyName,
  agencyLogoUrl,
  clientName,
  clientId,
  clientLogoUrl,
  projectName,
  projectId,
  count,
  postId,
}: {
  agencyName: string;
  agencyLogoUrl: string | null;
  clientName: string;
  clientId: string | null;
  clientLogoUrl: string | null;
  projectName: string;
  projectId: string | null;
  count: number;
  postId: string | null;
}) {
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

  const header = (right: React.ReactNode) => (
    <header className="rv-bar">
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG, drawn as is */}
      <img className="rv-bar-frank" src={BRAND.headerStrapline} alt="Frank" />
      <span className="rv-bar-sep" aria-hidden="true" />
      <Round url={agencyLogoUrl} name={agencyName} className="rv-agency rv-bar-client" />
      <nav className="rv-bar-crumb" aria-label="Where this is">
        <Round url={clientLogoUrl} name={clientName} className="rv-agency rv-clientlogo rv-bar-clientlogo" />
        {clientId ? (
          <GatedLink href={`/clients/${clientId}`} what={clientName} workspaceName={agencyName}>
            {clientName}
          </GatedLink>
        ) : (
          <span>{clientName}</span>
        )}
        <span className="rv-bar-slash" aria-hidden="true">
          /
        </span>
        <b>
          {projectId ? (
            <GatedLink href={`/projects/${projectId}`} what={projectName} workspaceName={agencyName}>
              {projectName}
            </GatedLink>
          ) : (
            projectName
          )}
        </b>
        <span className="rv-bar-count">
          {count} {count === 1 ? "post" : "posts"}
        </span>
      </nav>
      <span className="rv-bar-grow" />
      <LinkHelp />
      {right}
    </header>
  );

  // Nothing at the right until it's known who, so it never flips from guest
  // to you.
  if (isPending || !viewer) return header(null);

  if (!viewer.signedIn) {
    const back = typeof window === "undefined" ? "/" : window.location.pathname;
    return header(
      <>
        <a className="rv-bar-in" href={`/login?redirect_to=${encodeURIComponent(back)}`}>
          <span className="rv-bar-av guest" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
          </span>
          Sign in
        </a>
      </>,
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

  return header(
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
      </div>,
  );
}
