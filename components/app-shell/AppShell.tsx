import { Suspense } from "react";
import Link from "next/link";
import { NavRail } from "./NavRail";
import { Topbar } from "./Topbar";
import { AgencyTheme } from "./AgencyTheme";
import { ReadOnlyBanner } from "./ReadOnlyBanner";
import { ViewTransition } from "./ViewTransition";
import { UpdateReady } from "./UpdateReady";
import { MentionPop } from "./MentionPop";
import { AnnouncementPop } from "./AnnouncementPop";
import { TipCard } from "./TipCard";
import { TipSpotlight } from "./TipSpotlight";
import { FrankTour } from "./lazy-panels";
import { RoleTypePrompt } from "./RoleTypePrompt";
import { UnusedCollections } from "./UnusedCollections";
import { SampleClock } from "./SampleClock";
import { SettingsReturn } from "./SettingsReturn";
import { WarmLinks } from "./WarmLinks";
import { BRAND } from "@/lib/brand";
import type { RailSeed } from "@/lib/rail-seed";

export function AppShell({
  children,
  userInitials,
  userName,
  userEmail,
  railSeed,
  team,
}: {
  children: React.ReactNode;
  userInitials: string;
  userName: string | null;
  userEmail: string;
  // The opened page's client, read on the server (lib/rail-seed.ts).
  railSeed?: RailSeed | null;
  // The Dashboard is the team's only.
  team: boolean;
}) {
  return (
    <div className="app">
      <AgencyTheme />
      <WarmLinks />
      {/* Frank's logo in the top left corner (direct instruction), over the
          rail's top and into the header; it goes to the Dashboard, or for a client's
          people, to the clients list. */}
      <Link href={team ? "/home" : "/dashboard"} prefetch className="corner-logo" aria-label="Frank" title={team ? "Go to Dashboard" : "Go to all clients"}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG */}
        <img className="logo-rev" src={BRAND.headerReversed} alt="" />
        {/* On a light rail (the Paper preset, or any light colour), the
            dark version of the same logo. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG */}
        <img className="logo-ink" src={BRAND.headerStrapline} alt="" />
      </Link>
      <NavRail seed={railSeed ?? null} team={team} />
      <div className="main">
        <Topbar userInitials={userInitials} userName={userName} userEmail={userEmail} />
        <ReadOnlyBanner />
        <ViewTransition>{children}</ViewTransition>
        <UpdateReady />
        {/* Someone mentioned you (phase153). */}
        <MentionPop />
        {/* An Owner's announcement (phase218). */}
        <AnnouncementPop />
        <TipCard />
        <Suspense fallback={null}>
          <TipSpotlight />
        </Suspense>
        <FrankTour />
        <RoleTypePrompt />
        {/* Collections not used for a month (phase262). */}
        {team && <UnusedCollections />}
        <SampleClock />
        {/* Where Settings' X goes back to. */}
        <Suspense fallback={null}>
          <SettingsReturn />
        </Suspense>
      </div>
    </div>
  );
}
