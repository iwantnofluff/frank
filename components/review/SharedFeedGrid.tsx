"use client";

import type { ReviewController } from "@/hooks/use-review-controller";
import { useState } from "react";
import { LoadMore } from "@/components/creative-review/LoadMore";
import { FeedProfile, FeedTabs, LiveTile, type FeedTab } from "@/components/creative-review/FeedChrome";
import { EmptyTileArt } from "@/components/creative-review/FeedTileArt";
import { LivePostView } from "@/components/creative-review/LivePostView";
import { useSharedInstagramSlides } from "@/hooks/use-shared-review";
import type { LiveFeed } from "@/lib/instagram/store";
import { CommentCount } from "./CommentCount";
import { feedTileState } from "@/lib/post-live";
import { FeedStateLabel } from "@/components/creative-review/StagePill";
import { inFeedOf } from "@/lib/languages";
import { isSignedOff } from "@/lib/stage-labels";

const GRID_SLOTS = 9;

// A review link's Feed (phase54, then phase67): the client's profile, the
// project's posts in grid order, then the client's real posts once their
// Instagram is connected (placeholders until then, as on the Review page).
// The posts this link shares show their thumbnail, open on a click and show
// how many comments they have; an Approved or Live post it doesn't share
// shows its artwork, name and date but doesn't open (phase166); every other
// post is a tile with its stage (and its name while in Internal Review).
// Every tile carries its stage pill.
// As the Review page's Feed Preview writes a tile's date.
const tileDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function SharedFeedGrid({ controller, brandName }: { controller: ReviewController; brandName: string }) {
  const { liveFeed, liveLoading, creatives, feed: everyLanguage, active, goTo, setView } = controller;
  // In the open post's language only, as on its own page (inFeedOf).
  const open = everyLanguage.find((e) => e.id && e.id === active?.id);
  const feed = everyLanguage.filter((e) => inFeedOf(e, open));
  const [tab, setTab] = useState<FeedTab>("posts");
  // A live post opened in the post view, over the grid.
  const [openPost, setOpenPost] = useState<LiveFeed["posts"][number] | null>(null);
  const slides = useSharedInstagramSlides(controller.token, controller.passcode, openPost?.carousel ? openPost.id : null);
  const indexOf = new Map(creatives.map((c, i) => [c.id, i]));
  // Once found on the client's connected Instagram, the real post stands
  // for one, so it isn't shown twice, and each tile says Scheduled, Live
  // or Not found on Instagram by the post page's own rule (lib/post-live.ts
  // feedTileState; direct instruction, 1 Dec 2026).
  const [now] = useState(() => Date.now());
  const tileState = (e: (typeof feed)[number]) => {
    const c = e.id ? creatives[indexOf.get(e.id) ?? -1] : null;
    return feedTileState(c ?? { stage: e.stage, scheduled_at: e.date ?? null }, e.live_source ?? null, !!liveFeed, now);
  };
  // Posts, or just the Reels (a Reel-format post, or a real Reel).
  const planned = feed.filter((e) => (tab === "posts" || e.reel) && tileState(e) !== "hide");
  const live = liveFeed ? (tab === "reels" ? liveFeed.posts.filter((p) => p.reel) : liveFeed.posts) : [];
  const empties = tab === "reels" || liveFeed ? 0 : Math.max(0, GRID_SLOTS - planned.length);
  return (
    <div className="feedcard sharedfeed">
      {openPost && liveFeed && (
        <LivePostView
          post={openPost}
          profile={liveFeed.profile}
          slides={slides.data}
          slidesLoading={slides.isPending && !!openPost.carousel}
          onBack={() => setOpenPost(null)}
        />
      )}
      {/* The profile and its tabs, held together: on a phone they stick
          to the top once scrolled to, and the posts move under them
          (direct instruction). */}
      <div className="sharedfeed-head">
        <FeedProfile
          profile={liveFeed?.profile ?? null}
          fallbackName={liveFeed?.profile.username ?? brandName}
          logoUrl={controller.data?.status === "ok" ? controller.data.client_logo_url : null}
          loading={liveLoading}
        />
        <FeedTabs tab={tab} onTab={setTab} />
      </div>
      <div className={tab === "reels" ? "feedgrid reels" : "feedgrid"}>
        {planned.map((e, n) => {
          const i = e.id ? indexOf.get(e.id) : undefined;
          const c = i === undefined ? null : creatives[i];
          // Approved or Live, not on this link (phase166, direct
          // instruction): its artwork, name and date, as the link's own
          // posts show them, but it doesn't open.
          if ((!c || i === undefined) && isSignedOff(e.stage)) {
            const url = e.cover_url ?? null;
            return (
              <div key={`done-${n}`} className="feedgrid-tile sharedfeed-planned sharedfeed-done" title={e.name ?? undefined}>
                {url && e.cover_video ? (
                  <video src={`${url}#t=0.1`} muted playsInline preload="metadata" aria-label={e.name ?? undefined} />
                ) : url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
                  <img src={url} alt={e.name ?? ""} loading="lazy" decoding="async" />
                ) : null}
                <div className={url ? "pp-art-overlay" : "pp-art-overlay bare"}>
                  {e.name && <div className="pp-art-title">{e.name}</div>}
                  {e.date && <div className="pp-art-time">{tileDate(e.date)}</div>}
                </div>
                <FeedStateLabel state={tileState(e)} stage={e.stage} />
              </div>
            );
          }
          if (!c || i === undefined) {
            return (
              <div key={`stage-${n}`} className="feedgrid-tile-empty sharedfeed-stage">
                {/* Named while in Internal Review (phase68); otherwise its
                    stage alone. */}
                {e.name && <span className="sharedfeed-name">{e.name}</span>}
                <FeedStateLabel state={tileState(e)} stage={e.stage} />
              </div>
            );
          }
          // A video's thumbnail when it has one (phase118, direct
          // instruction), as the feed shows it; else the artwork.
          // Small copies first (lib/artwork-preview.ts): a tile is small.
          const thumb = c.thumbnail?.small_url ?? c.thumbnail?.signed_url ?? null;
          const url = thumb ?? c.asset?.small_url ?? c.asset?.signed_url ?? null;
          const video = !thumb && !!c.asset?.mime_type.startsWith("video/");
          return (
            <button
              key={c.id}
              type="button"
              className="feedgrid-tile sharedfeed-planned"
              title={c.name}
              aria-current={c.id === active?.id}
              onClick={() => {
                goTo(i);
                setView("post");
              }}
            >
              {/* Its thumbnail (direct instruction): the image, or a video's
                  first frame, as the Review page's Feed Preview shows them. */}
              {url && video ? (
                <video src={`${url}#t=0.1`} muted playsInline preload="metadata" aria-label={c.name} />
              ) : url ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
                <img src={url} alt={c.name} loading="lazy" decoding="async" />
              ) : null}
              {/* Its title and live date, centred, as on the Review page's
                  Feed Preview (direct instruction: the two the same). */}
              <div className={url ? "pp-art-overlay" : "pp-art-overlay bare"}>
                <div className="pp-art-title">{c.name}</div>
                {c.scheduled_at && <div className="pp-art-time">{tileDate(c.scheduled_at)}</div>}
              </div>
              <FeedStateLabel state={tileState(e)} stage={c.stage} />
              <CommentCount n={c.comments.length} />
            </button>
          );
        })}
        {live.map((p) => (
          <LiveTile key={p.id} post={p} onOpen={() => setOpenPost(p)} />
        ))}
        {/* Until the client's Instagram is connected: placeholders for their
            real posts, as the Review page's Feed Preview shows. */}
        {Array.from({ length: empties }).map((_, i) => (
          <div key={`empty-${i}`} className="feedgrid-tile-empty">
            <EmptyTileArt loading={liveLoading} />
          </div>
        ))}
        {liveFeed && <LoadMore {...controller.liveMore} />}
      </div>
      {feed.length < everyLanguage.length && <p className="fp-note">Showing {open?.language} posts only, like the one that&rsquo;s open.</p>}
    </div>
  );
}
