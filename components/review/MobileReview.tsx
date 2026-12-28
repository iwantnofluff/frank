"use client";

import { CopyFieldsPreview } from "@/components/creative-review/CopyFieldsPreview";
import type { ReviewController } from "@/hooks/use-review-controller";
import { SharedFeedGrid } from "./SharedFeedGrid";
import { ICONS } from "@/components/creative-review/ReviewNav";
import { ReviewBrandHeader } from "./ReviewBrandHeader";
import { useReviewViewer } from "@/hooks/use-review-viewer";
import { LinkCommentHead } from "./LinkCommentHead";
import { TeamComments, useTeamMarks, useTeamOnPost } from "./TeamComments";
import { CommentCountJump, CommentJump, useSwipe } from "./mobile-gestures";
import { copySummaryParts, postFormats, variantCountsOf } from "@/lib/formats";
import { FormatSwitch } from "@/components/creative-review/FormatSwitch";
import { PlatformPost } from "@/components/creative-review/PlatformPost";
import { VariantSelects, hasVariantChoice, restoreVideos, variantFields } from "@/components/creative-review/VariantPicker";
import { VersionsMenu } from "@/components/creative-review/VersionsMenu";
import { useState } from "react";
import { ReviewMedia, hasPictures } from "./ReviewMedia";
import { QuickCommentBar, QuickCommentContext } from "./QuickComment";
import { ReviewBrief } from "./ReviewBrief";
import { MomentBadge, pickComment, pickFromCard } from "./MomentBadge";
import { ClosedReason, SettledBy } from "@/components/creative-review/ClosedNote";
import { SharedCommentText } from "./SharedCommentText";
import { LinkReactions } from "./LinkReactions";
import { GuestComposer } from "./GuestComposer";
import { STAGE } from "@/lib/stage-labels";

export function MobileReview({
  controller,
  clientName,
  projectName,
  agencyName,
  logoUrl,
  shown,
}: {
  controller: ReviewController;
  clientName: string;
  projectName: string;
  agencyName: string;
  logoUrl: string | null;
  shown: boolean; // the layout on screen (phone or desktop)
}) {
  const { creatives, active, activeIndex, goTo } = controller;
  // A Meta ad's caption and headline shown (Versions), as on a
  // computer (reported directly, 17 Dec 2026: a phone only ever showed A).
  const [captionVariant, setCaptionVariant] = useState("primary");
  const [headlineVariant, setHeadlineVariant] = useState("headline");
  const variantFormats = [controller.shownFormat].filter(Boolean) as string[];
  // Signed in, and on the workspace's team: the post's name links into Frank.
  const { data: viewer } = useReviewViewer();
  const team = useTeamOnPost(active?.id);
  // The team's own pins and areas, Private ones included (phase184).
  const { marks: teamMarks } = useTeamMarks(active?.id, team);
  const clientLogoUrl = controller.data?.status === "ok" ? controller.data.client_logo_url : null;
  // An Instagram post under the client's Instagram handle and picture once
  // it's connected, as Instagram shows it (direct instruction, 13 Dec
  // 2026); its name and logo until then, and on every other platform.
  const igProfile = controller.liveFeed?.profile ?? null;
  // Swiping sideways moves between posts (direct instruction), as on
  // Instagram; not when it starts on a carousel's slides or a video, where a
  // thumb is after the arrows or the timeline.
  const swipe = useSwipe(
    (dir) => goTo(activeIndex + dir),
    (target) => {
      if (!(target as Element).closest?.(".ig-media")) return true;
      const slides = active?.slides?.length ?? 0;
      return slides <= 1 && !active?.asset?.mime_type.startsWith("video/");
    },
  );

  return (
    // The comment bubble over the artwork (QuickComment), while this is the
    // layout on screen.
    <QuickCommentContext.Provider value={shown}>
    {shown && <QuickCommentBar />}
    <div className="phone">
      <div className="ph-screen">
        <div className="m-top">
          <ReviewBrandHeader
            agencyName={agencyName}
            agencyLogoUrl={logoUrl}
            clientName={clientName}
            clientId={controller.data?.status === "ok" ? controller.data.client_id : null}
            projectName={projectName}
            projectId={controller.data?.status === "ok" ? controller.data.project.id : null}
            // The logos and Help are in the page's header (direct
            // instruction, 15 Dec 2026).
            logos={false}
            // Brief, Content and Feed as the Review page's icons, in line
            // with the logos (direct instruction), in place of the switch
            // under it.
            tools={
              <>
              <div className="m-views" role="group" aria-label="View">
                <button
                  type="button"
                  className="m-view"
                  aria-label="Brief"
                  title="Brief"
                  aria-pressed={controller.view === "brief"}
                  onClick={() => controller.setView("brief")}
                >
                  <svg className="rn-ic" viewBox="0 0 1200 1200" aria-hidden="true">
                    {ICONS.brief}
                  </svg>
                </button>
                <button
                  type="button"
                  className="m-view"
                  aria-label="Content"
                  title="Content"
                  aria-pressed={controller.view === "post"}
                  onClick={() => controller.setView("post")}
                >
                  <svg className="rn-ic" viewBox="0 0 1200 1200" aria-hidden="true">
                    {ICONS.content}
                  </svg>
                </button>
                {controller.feedShown && (
                <button
                  type="button"
                  className="m-view"
                  aria-label="Feed"
                  title="Feed"
                  aria-pressed={controller.view === "feed"}
                  onClick={() => controller.setView("feed")}
                >
                  <svg className="rn-ic" viewBox="0 0 1200 1200" aria-hidden="true">
                    {ICONS.feed}
                  </svg>
                </button>
                )}
              </div>
              </>
            }
            // The client, then the post and its format under it (direct
            // instruction), so the post itself starts higher.
            detail={
              active ? (
                <>
                  <span className="rv-post">
                    {/* For the workspace's team, the post's own page in Frank. */}
                    {viewer?.isTeam ? (
                      <a className="rv-link" href={`/creatives/${active.id}`}>
                        {active.name}
                      </a>
                    ) : (
                      active.name
                    )}
                  </span>
                  <FormatSwitch className="" formats={postFormats(active)} shown={controller.shownFormat} onShow={controller.setShownFormat} />
                  {/* Its comment count under the format (direct instruction,
                      15 Dec 2026), to its comment box. */}
                  {controller.view === "post" && (
                    <span className="m-cmts">
                      <CommentCountJump count={active.comments.length} scope="review" />
                      {/* Versions, as on the post's page (direct instruction,
                          17 Dec 2026): an ad's captions and headlines. */}
                      {hasVariantChoice(active.copy?.fields, variantFormats, variantCountsOf(active)) && (
                        <VersionsMenu
                          old={captionVariant !== "primary" || headlineVariant !== "headline"}
                          flashAt={null}
                          onReset={() => {
                            setCaptionVariant("primary");
                            setHeadlineVariant("headline");
                            restoreVideos();
                          }}
                        >
                          <VariantSelects
                            separator={false}
                            fields={active.copy?.fields}
                            formats={variantFormats}
                            counts={variantCountsOf(active)}
                            caption={captionVariant}
                            headline={headlineVariant}
                            onCaption={setCaptionVariant}
                            onHeadline={setHeadlineVariant}
                          />
                        </VersionsMenu>
                      )}
                    </span>
                  )}
                </>
              ) : undefined
            }
            aside={
              // Which post of how many, with the arrows beside it (direct
              // instruction: in place of the bar under the switch), at the
              // block's bottom right (15 Dec 2026).
              <div className="m-aside">
              <div className="m-step">
                {creatives.length > 1 && (
                  <button
                    type="button"
                    className="m-arrow"
                    aria-label={`Previous ${controller.word.lower}`}
                    disabled={activeIndex === 0}
                    onClick={() => goTo(activeIndex - 1)}
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="M15 18l-6-6 6-6" />
                    </svg>
                  </button>
                )}
                <span className="m-count">
                  {creatives.length ? activeIndex + 1 : 0} / {creatives.length}
                </span>
                {creatives.length > 1 && (
                  <button
                    type="button"
                    className="m-arrow"
                    aria-label={`Next ${controller.word.lower}`}
                    disabled={activeIndex === creatives.length - 1}
                    onClick={() => goTo(activeIndex + 1)}
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </button>
                )}
              </div>
              </div>
            }
          />
        </div>

        <div className="m-scroll">
          {controller.view === "feed" ? (
            // In the same frame as a post on Content (direct instruction:
            // match it exactly), its profile and tabs sticking.
            <div className="m-body">
              <SharedFeedGrid controller={controller} brandName={clientName} />
            </div>
          ) : (
          <div className="m-body" onTouchStart={swipe.start} onTouchEnd={swipe.end}>
            {/* The page's grey above a post's stuck header, as before it
                scrolled (direct instruction, 15 Dec 2026). */}
            <div className="m-stickgap" aria-hidden="true" />
            {!active ? (
              <div className="m-empty">
                <b>Nothing to review</b>
                <p>There&rsquo;s nothing in scope for this link right now.</p>
              </div>
            ) : controller.view === "brief" ? (
              <div className="m-brief">
                <ReviewBrief
                  active={active}
                  delivery={controller.data?.status === "ok" ? controller.data.project.delivery : "scheduled"}
                />
              </div>
            ) : (
              <>
              {/* Not what this link was sent for, but waiting for review
                  too (direct instruction); it comes after the link's own. */}
              {controller.hasSent && !controller.isSent(active) && active.stage === STAGE.review && (
                <div className="m-meta">
                  <div className="m-also">Also waiting for your review</div>
                </div>
              )}
              <div className="m-card">
                {/* As its platform shows it (PlatformPost), with the client's
                    logo beside the handle (direct instruction). */}
                <PlatformPost
                  format={controller.shownFormat}
                  frame="card"
                  accountName={clientName}
                  avatarUrl={clientLogoUrl}
                  instagram={igProfile}
                  media={<ReviewMedia active={active} controller={controller} shown={shown} canPlace marks={teamMarks} />}
                  fields={variantFields(active.copy?.fields, captionVariant, headlineVariant, variantCountsOf(active))}
                  commentButton={<CommentJump variant="mobile" />}
                  fallback={
                    // No main text: the post's other copy (a listing's Title,
                    // Bullet Points and Description), under the images.
                    active.copy?.fields && copySummaryParts(active.copy.fields, postFormats(active)).others.length ? (
                      <CopyFieldsPreview fields={active.copy.fields} formatIds={postFormats(active)} />
                    ) : undefined
                  }
                />
              </div>
              </>
            )}

            {/* The team, signed in: the post's own comments (phase150). */}
            {active && team && <TeamComments creativeId={active.id} controller={controller} canAnnotate={hasPictures(active)} />}
            {!team && active?.comments.map((c) => (
              <div
                className={`m-cmt${controller.highlightedCommentId === c.id ? " act" : ""}${c.id.startsWith("pending-") ? " pending" : ""}${c.closed ? " closed" : ""}`}
                key={c.id}
                onClick={pickFromCard(c, controller)}
                style={pickComment(c, controller) ? { cursor: "pointer" } : undefined}
              >
                <div className="ch">
                  <LinkCommentHead comment={c} avatarClass="av" clientName={clientName} agencyName={agencyName} clientLogoUrl={clientLogoUrl} />
                </div>
                <MomentBadge comment={c} controller={controller} />
                <SharedCommentText comment={c} controller={controller} />
                <LinkReactions comment={c} controller={controller} />
                {c.closed && (
                  <div className="cmt-shut">
                    <ClosedReason reason={c.closed.reason} />
                    <SettledBy closed by={c.closed.by} at={c.closed.at} />
                  </div>
                )}
              </div>
            ))}
          </div>
          )}
        </div>

        {active && !team && controller.view === "post" && <GuestComposer controller={controller} variant="mobile" />}
      </div>
    </div>
    </QuickCommentContext.Provider>
  );
}
