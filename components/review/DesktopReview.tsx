"use client";

import { CopyFieldsPreview } from "@/components/creative-review/CopyFieldsPreview";
import { ReviewBrandHeader } from "./ReviewBrandHeader";
import { CommentsRail, HideCommentsButton, commentsHiddenNow, setCommentsHidden, useCommentsHidden, useCommentsShortcut } from "./CommentsToggle";
import { useComments } from "@/hooks/use-comments";
import { useOpenAtNewest } from "@/components/creative-review/open-at-newest";
import { useEffect, useRef, useState } from "react";
import { VariantSelects, hasVariantChoice, restoreVideos, variantFields } from "@/components/creative-review/VariantPicker";
import { VersionsMenu } from "@/components/creative-review/VersionsMenu";
import type { ReviewController } from "@/hooks/use-review-controller";
import { SharedFeedGrid } from "./SharedFeedGrid";
import { CommentCount } from "./CommentCount";
import { LinkCommentHead } from "./LinkCommentHead";
import { TeamComments, useTeamMarks, useTeamOnPost } from "./TeamComments";
import { CommentJump } from "./mobile-gestures";
import { reviewGroup } from "./review-group";
import { STAGE } from "@/lib/stage-labels";
import { type ReviewSection } from "@/components/creative-review/ReviewNav";
import { SectionRail } from "@/components/creative-review/SectionRail";
import { copySummaryParts, formatsLabel, postFormats, postSize, variantCountsOf } from "@/lib/formats";
import { FormatSwitch } from "@/components/creative-review/FormatSwitch";
import { PlatformPost } from "@/components/creative-review/PlatformPost";
import { postTemplate, tabletOrientation } from "@/lib/post-templates";
import { ReviewMedia, hasPictures } from "./ReviewMedia";
import { ReviewBrief } from "./ReviewBrief";
import { MomentBadge, pickComment, pickFromCard } from "./MomentBadge";
import { ClosedReason, SettledBy } from "@/components/creative-review/ClosedNote";
import { SharedCommentText } from "./SharedCommentText";
import { LinkReactions } from "./LinkReactions";
import { GuestComposer } from "./GuestComposer";
import { PhoneFrame } from "@/components/creative-review/PhoneFrame";
import { ScrollHint } from "@/components/creative-review/ScrollHint";
import { publishDate } from "@/lib/publish-date";

// Kept free above the phone for a format switch, on Content and Feed alike,
// so the phone is one size and in one place whichever is shown (reported
// directly: it moved when switching). The scroll note follows the pointer
// now (ScrollHint), so needs no room. No title above it (direct
// instruction: the list names the post).
const RESERVE = 40;

const SECTIONS: { id: ReviewSection; label: string }[] = [
  { id: "brief", label: "Brief" },
  { id: "content", label: "Content" },
  { id: "feed", label: "Feed" },
];

export function DesktopReview({
  controller,
  clientName,
  projectName,
  agencyName,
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
  // Signed in and on the team, able to see this post: its own comments.
  const team = useTeamOnPost(active?.id);
  // The team's own pins and areas, Private ones included (phase184).
  const { marks: teamMarks } = useTeamMarks(active?.id, team);
  // Signed in, and on the workspace's team: the post's name links into Frank.
  // The project's kind, for each post's date after its name.
  const projectDelivery = controller.data?.status === "ok" ? controller.data.project.delivery : null;
  // Other Content's formats sit in an iPad (decided directly).
  const device = postTemplate(controller.shownFormat).device;
  // An iPad or a desktop window: wide, laid out as an iPad.
  const tablet = device !== "phone";
  // Which way the iPad's held: an email upright, a board as its artwork
  // is (tabletOrientation), the iPad a fixed size (decided directly).
  const orientation = (artRatio: number | null) => tabletOrientation(controller.shownFormat, active ? postSize(controller.shownFormat, active.sizes) : null, artRatio);
  const clientLogoUrl = controller.data?.status === "ok" ? controller.data.client_logo_url : null;
  // An Instagram post under the client's Instagram handle and picture once
  // it's connected, as Instagram shows it (direct instruction, 13 Dec
  // 2026); its name and logo until then, and on every other platform.
  const igProfile = controller.liveFeed?.profile ?? null;
  // Each post starts at the top of the phone's screen.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [active?.id, controller.view]);
  // Its comments open at the newest.
  const cmtsList = useOpenAtNewest(active?.id, !!active);
  // Folded away (CommentsToggle), to the open count: the team's unresolved
  // threads, a visitor's every comment (all they see is open).
  const commentsHidden = useCommentsHidden();
  // A Meta ad's caption and headline shown (Versions): A to start.
  const [captionVariant, setCaptionVariant] = useState("primary");
  const [headlineVariant, setHeadlineVariant] = useState("headline");
  const variantFormats = [controller.shownFormat].filter(Boolean) as string[];
  // Versions, as on the post's page (direct instruction, 17 Dec 2026):
  // only an ad's captions and headlines here, the link showing the latest
  // of everything else.
  const versionsShown =
    controller.view === "post" && !!active && hasVariantChoice(active.copy?.fields, variantFormats, variantCountsOf(active));
  useCommentsShortcut(!!active);
  const { data: teamComments } = useComments(team && active ? active.id : "");
  const openComments = team ? (teamComments ?? []).filter((c) => !c.parent_id && !c.resolved_at).length : (active?.comments.length ?? 0);
  // A pin picked on the artwork brings them back.
  useEffect(() => {
    if (controller.highlightedCommentId && commentsHiddenNow()) setCommentsHidden(false);
  }, [controller.highlightedCommentId]);

  return (
    <div className="browser">
      <div className={`br-screen${commentsHidden ? " cmtshidden" : ""}`}>
        <div className="dk-list">
          {/* The client and project at the list's top (direct instruction,
              15 Dec 2026); the logos are in the page's header. */}
          <div className="dk-lh">
            <ReviewBrandHeader
              agencyName={agencyName}
              agencyLogoUrl={null}
              logos={false}
              clientName={clientName}
              clientId={controller.data?.status === "ok" ? controller.data.client_id : null}
              projectName={projectName}
              projectId={controller.data?.status === "ok" ? controller.data.project.id : null}
              count={`${creatives.length} ${creatives.length === 1 ? controller.word.lower : controller.word.manyLower}`}
              clientLogoUrl={clientLogoUrl}
            />
          </div>
          <div className="dk-items">
            {/* One level of heading (direct instruction): what this link
                was sent for, then the project's other posts waiting for
                review (or, for a link to the whole project, what's waiting),
                then recent approvals (review-group.ts). */}
            {controller.sections.map((sec) => {
              const start = creatives.indexOf(sec.items[0]);
              return (
                <div key={sec.id} className="dk-sec">
                  <div className="dk-sec-h">
                    {sec.label} <span>{sec.items.length}</span>
                  </div>
                  {sec.id === "approved" && (
                    // When Approved artwork goes (direct instruction), from
                    // the client's Preferences.
                    <div className="dk-sec-note">
                      {controller.approvedDays !== null && `Last ${controller.approvedDays} days · `}Artwork removed{" "}
                      {controller.data?.status === "ok" ? controller.data.artwork_keep_days : 7} days after going live
                    </div>
                  )}
                  {sec.items.map((c, k) => {
                    const i = start + k;
                    // The client's: when it goes live (phase140).
                    const date = publishDate(projectDelivery, c.scheduled_at, c.publish_on ?? c.due_on);
                    return (
                      <button
                        key={c.id}
                        className="dk-item"
                        aria-current={i === activeIndex}
                        onClick={() => {
                          goTo(i);
                          controller.setView("post");
                        }}
                      >
                        <div className="t">
                          {/* Its date above its name (direct instruction). */}
                          {date && <span className="dk-date">{date}</span>}
                          <b>{c.name}</b>
                          <span className="fmt">{formatsLabel(postFormats(c))}</span>
                        </div>
                        {c.stage === STAGE.review && reviewGroup(c) === "commented" && <span className="dk-tag">Commented</span>}
                        <CommentCount n={c.comments.length} />
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* As the post's page (direct instruction): Brief, Content and Feed
            as icons in a bar above the phone, each named on hover; no
            versions or sharing here. */}
        <div className="dk-center">
        <div className="dk-bar">
          <SectionRail
            sections={controller.feedShown ? SECTIONS : SECTIONS.filter((s) => s.id !== "feed")}
            active={controller.view === "post" ? "content" : controller.view}
            onSelect={(section) => controller.setView(section === "feed" || section === "brief" ? section : "post")}
          />
          {versionsShown && active && (
            <div className="dk-versions">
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
            </div>
          )}
        </div>
        <div className="dk-main">
          {controller.view === "feed" ? (
            <div className="dk-card">
              <PhoneFrame reserve={RESERVE}>
                <SharedFeedGrid controller={controller} brandName={clientName} />
              </PhoneFrame>
            </div>
          ) : controller.view === "brief" && active ? (
            <div className="dk-brief">
              <ReviewBrief active={active} delivery={projectDelivery ?? "scheduled"} />
            </div>
          ) : !active ? (
            <div className="m-empty">
              <b>Nothing to review</b>
              <p>There&rsquo;s nothing in scope for this link right now.</p>
            </div>
          ) : (
            <div className={`dk-card${tablet ? " wide" : ""}`}>
              {/* Several formats: which the post is shown as (FormatSwitch). */}
              {postFormats(active).length > 1 && (
                <FormatSwitch className="dk-fmt" formats={postFormats(active)} shown={controller.shownFormat} onShow={controller.setShownFormat} />
              )}
              {/* In the same phone as the Review page (direct instruction:
                  desktop only; the phone layout is the phone itself). It
                  fits the window, and the post scrolls inside it. */}
              <ScrollHint formats={active ? postFormats(active) : []}>
              <PhoneFrame device={device} orientation={orientation} reserve={RESERVE}>
                {/* The phone's "Posts" bar; not on an iPad. */}
                {!tablet && (
                  <div className="lpv-bar">
                    {/* Back to the feed, as on the post's page. */}
                    <button type="button" className="lpv-back" aria-label="Back to the feed" onClick={() => controller.setView("feed")}>
                      <svg viewBox="0 0 24 24">
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                    </button>
                    <b>Posts</b>
                  </div>
                )}
                <div className="pf-scroll" ref={scroller}>
                  {/* As its platform shows it (PlatformPost), with the
                      client's logo beside the handle (direct instruction). */}
                  <PlatformPost
                    format={controller.shownFormat}
                    frame="phone"
                    accountName={clientName}
                    avatarUrl={clientLogoUrl}
                    instagram={igProfile}
                    media={<ReviewMedia active={active} controller={controller} shown={shown} canPlace marks={teamMarks} reelFull />}
                    fields={variantFields(active.copy?.fields, captionVariant, headlineVariant, variantCountsOf(active))}
                    commentButton={<CommentJump variant="desktop" />}
                    fallback={
                      // No main text: the post's other copy (a listing's
                      // Title, Bullet Points and Description), under the images.
                      active.copy?.fields && copySummaryParts(active.copy.fields, postFormats(active)).others.length ? (
                        <CopyFieldsPreview fields={active.copy.fields} formatIds={postFormats(active)} />
                      ) : undefined
                    }
                  />
                </div>
              </PhoneFrame>
              </ScrollHint>
            </div>
          )}
        </div>
        </div>

        <div className="dk-side">
          {/* The team, signed in: the post's own comments (phase150). */}
          {active && team ? (
            <TeamComments creativeId={active.id} controller={controller} canAnnotate={hasPictures(active)} hideable />
          ) : (
            <>
              <div className="dk-sh">
                <b>Comments</b>
                <span className="n">{active?.comments.length ?? 0}</span>
                <HideCommentsButton />
              </div>
              <div className="dk-cmts" ref={cmtsList}>
                {active?.comments.length === 0 && (
                  <p className="sub">No comments yet.</p>
                )}
                {active?.comments.map((c) => (
                  <div
                    className={`cmt${controller.highlightedCommentId === c.id ? " act" : ""}${c.id.startsWith("pending-") ? " pending" : ""}${c.closed ? " closed" : ""}`}
                    key={c.id}
                    onClick={pickFromCard(c, controller)}
                    style={pickComment(c, controller) ? { cursor: "pointer" } : undefined}
                  >
                    <div className="cmt-h">
                      <LinkCommentHead comment={c} avatarClass="who" clientName={clientName} agencyName={agencyName} clientLogoUrl={clientLogoUrl} />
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
              {active && <GuestComposer controller={controller} variant="desktop" />}
            </>
          )}
          {commentsHidden && <CommentsRail open={openComments} comments={team ? (teamComments ?? []) : []} />}
        </div>
      </div>
    </div>
  );
}
