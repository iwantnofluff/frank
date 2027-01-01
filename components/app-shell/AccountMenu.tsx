"use client";

import { CURRENT } from "@/lib/current-release";
import { displayVersion } from "@/lib/release-version";
import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { useMyProfile } from "@/hooks/use-my-profile";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { forgetSignedUrls } from "@/hooks/use-avatar-urls";
import { useMyWorkspaces } from "@/hooks/use-my-workspaces";
import { useFrankAdminLink } from "@/hooks/use-frank-admin-link";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import { startTour, tourKind } from "@/lib/tour";
import { useDisplayScale } from "./DisplaySize";
import { LightDarkSwitch, SizeSwitch } from "./LookSwitches";

// Your picture at the top right of the header (direct instruction, moved
// from the foot of the rail): My Profile, Settings for the agency's team
// (moved here from the agency's mark), then Sign out after a divider. The
// same .colpop/.cpr shell RowActionsMenu uses, opening below it. With more
// than one workspace, a switcher between them (direct instruction, like
// Slack): one sign-in covers them all (lib/tenant.ts).
// "6 Dec 2026".
const versionDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function AccountMenu({
  initials,
  name,
  email,
  showSettings,
}: {
  initials: string;
  name: string | null;
  email: string;
  // Settings is the agency's team's, not a client's people's.
  showSettings: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  // Opens and closes with motion (hooks/use-presence.ts).
  const pop = usePresence(anchor);
  const [signingOut, setSigningOut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // The picture itself: a press on it is its own toggle, not "outside"
  // (reported directly, 5 Dec 2026: clicking it again closed and reopened).
  const trigger = useRef<HTMLButtonElement>(null);
  // Frank Tour (phase144): for anyone with a tour, on a computer.
  const { data: agency } = useMyAgency();
  const { data: membership } = useMyMembership(agency?.agencyId);
  const phone = usePhoneScreen();
  const hasTour = !phone && !!tourKind(membership?.role, membership?.client_id);
  const adminLink = useFrankAdminLink();
  const { data: profile, isPending: profilePending } = useMyProfile();
  const { data: photos } = useAvatarUrls([profile?.avatar_asset_id]);
  const photoUrl = profile?.avatar_asset_id ? photos?.[profile.avatar_asset_id] : undefined;
  // Picking a size in the menu moves the picture it hangs from.
  const [moved, setMoved] = useState<DOMRect | null>(null);
  const scale = useDisplayScale();
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMoved(trigger.current?.getBoundingClientRect() ?? null));
    return () => cancelAnimationFrame(frame);
  }, [scale]);
  useViewportFit(ref, pop.shown && (moved ?? pop.shown), { side: "below", gap: 6, align: "end" });
  const { data: mine } = useMyWorkspaces(true);
  const workspaces = mine?.switchable && mine.workspaces.length > 1 ? mine.workspaces : [];

  useEffect(() => {
    if (!anchor) return;
    function onMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      if (trigger.current?.contains(t)) return;
      if (ref.current && !ref.current.contains(t)) setAnchor(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAnchor(null);
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [anchor]);

  async function signOut() {
    setSigningOut(true);
    await createClient().auth.signOut();
    forgetSignedUrls();
    // Nothing from this session may be shown to whoever signs in next.
    queryClient.clear();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="avatar topavatar"
        title="Your account"
        aria-label="Your account"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        style={photoUrl ? { overflow: "hidden" } : undefined}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setMoved(null);
          setAnchor((prev) => (prev ? null : rect));
        }}
      >
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
          <img src={photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : profilePending || profile?.avatar_asset_id ? null : (
          // Initials only when there's no photo, never before one arrives
          // (direct instruction: no flashing in).
          initials
        )}
      </button>
      {pop.shown && (
        <div className={`colpop on motion acctmenu${pop.isOpen ? " is-open" : ""}`} ref={ref} role="menu" aria-label="Your account">
          <div className="cp-b" style={{ padding: "4px 4px" }}>
            <div className="acct-who">
              {(profile?.name ?? name) && <div className="acct-name">{profile?.name ?? name}</div>}
              {profile?.designation && <div className="acct-sub">{profile.designation}</div>}
              <div className="acct-sub acct-email">{email}</div>
            </div>
            {workspaces.length > 0 && (
              <>
                <div className="ws-h">Workspaces</div>
                {workspaces.map((w) =>
                  w.current ? (
                    <div key={w.id} className="cpr ws-row" role="menuitem" aria-current="true" aria-disabled="true">
                      <WorkspaceMark name={w.name} logoUrl={w.logoUrl} />
                      <span className="cn">{w.name}</span>
                      <svg className="ws-tick" viewBox="0 0 24 24" aria-label="Current workspace">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </div>
                  ) : (
                    <a key={w.id} href={`${w.url}/home`} role="menuitem" className="cpr ws-row">
                      <WorkspaceMark name={w.name} logoUrl={w.logoUrl} />
                      <span className="cn">{w.name}</span>
                      {w.paused && <span className="ws-paused">Paused</span>}
                    </a>
                  ),
                )}
                <div className="menusep" role="separator" />
              </>
            )}
            {/* My Profile, What's New and Workspace Settings are pages made
                for a computer: not on a phone (decided directly, 6 Dec 2026). */}
            {!phone && (
              <Link href="/profile" role="menuitem" className="cpr" onClick={() => setAnchor(null)}>
                <span className="cn">My Profile</span>
              </Link>
            )}
            {/* What's changed in Frank, the team's (Settings → General →
                Updates); no dot for something new (decided directly, 6 Dec
                2026). */}
            {showSettings && !phone && (
              <Link href="/settings/general/updates" role="menuitem" className="cpr" onClick={() => setAnchor(null)}>
                <span className="cn">What&rsquo;s New</span>
              </Link>
            )}
            {showSettings && !phone && (
              <Link href="/settings" role="menuitem" className="cpr" onClick={() => setAnchor(null)}>
                <span className="cn">Workspace Settings</span>
              </Link>
            )}
            {/* Under Workspace Settings (direct instruction): replays the tour. */}
            {hasTour && (
              <button
                type="button"
                role="menuitem"
                className="cpr"
                onClick={() => {
                  setAnchor(null);
                  startTour();
                }}
              >
                <span className="cn">Frank Tour</span>
              </button>
            )}
            {adminLink && (
              <a href={adminLink} role="menuitem" className="cpr" onClick={() => setAnchor(null)}>
                <span className="cn">Frank Admin</span>
              </a>
            )}
            {/* Size above Light/Dark: a smaller one draws the menu up under the
                pointer, which mustn't land on Sign out. */}
            <SizeSwitch />
            <LightDarkSwitch />
            <div className="menusep" role="separator" />
            <button
              type="button"
              role="menuitem"
              className="cpr"
              disabled={signingOut}
              onClick={signOut}
            >
              <span className="cn">{signingOut ? "Signing out…" : "Sign out"}</span>
            </button>
            {/* The version you're on, and when it came out (decided directly,
                6 Dec 2026). */}
            <p className="acct-version">
              Frank {displayVersion(CURRENT.version)} · {versionDate(CURRENT.date)}
            </p>
          </div>
        </div>
      )}
    </>
  );
}

// A workspace's logo, or its initial without one.
function WorkspaceMark({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
    <img className="ws-mark" src={logoUrl} alt="" />
  ) : (
    <span className="ws-mark ws-initial" aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "W"}
    </span>
  );
}
