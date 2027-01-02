"use client";

import { useICanApprove } from "@/hooks/use-approval-rights";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CreativeListRow } from "@/hooks/use-creatives";
import { useCopyVersionsByCreative } from "@/hooks/use-copy-versions-by-creative";
import { useArtworkByCreative } from "@/hooks/use-artwork-by-creative";
import { useThumbnailsByCreative } from "@/hooks/use-thumbnails";
import { useProjectViewStore } from "@/store/project-view-store";
import { ProjectTimeline } from "@/components/project/ProjectTimeline";
import { useAssetLinksByCreative } from "@/hooks/use-asset-links";
import { useHiddenStatusIds, useProjectStatuses, type StageStatus } from "@/hooks/use-stage-statuses";
import { canApproveConcept } from "@/hooks/use-approve-concept";
import { statusOptions } from "@/lib/project-statuses";
import { exceptionLabel, isIdea, stageColor, stageLabel } from "@/lib/stage-labels";
import { publishDate } from "@/lib/publish-date";
import { formatsLabel, postFormats } from "@/lib/formats";
import { itemWord } from "@/lib/item-word";
import { PLATFORM_OPTIONS, SHAPE_OPTIONS, greyedPlatforms, greyedShapes, hasNamedShape, matchesFilter, ALL_STATUSES, HAS_FILTERS, TYPE_FILTERS, type HasFilter, type PlatformKey, type StatusKey, type TypeFilter, type ShapeKey } from "@/lib/post-filters";
import { ALL_LANGUAGE_KEYS, type LanguageKey } from "@/lib/languages";
import { FiltersMenu } from "@/components/project/FiltersMenu";
import { StatusFilterMenu } from "@/components/project/StatusFilterMenu";
import { TickFilterMenu } from "@/components/project/TickFilterMenu";
import { CollectionFilter } from "@/components/project/CollectionFilter";
import { LanguageFilterMenu } from "@/components/project/LanguageFilterMenu";
import { CopyCaptionChip } from "@/components/project/CopyCaptionChip";
import { OpenAsset } from "@/components/project/OpenAsset";
import { ApproveConceptButton } from "@/components/project/ApproveConceptButton";
import { StagePillMenu } from "@/components/project/StagePillMenu";
import { useFocusRow } from "@/components/project/use-focus-row";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// A project on a phone (direct instruction): its posts as cards, a month at
// a time, in date order, for copying captions and opening Final Assets. Each
// card: its date and stage (the team's status within it), its name, its
// caption on one line with See more (direct instruction), and Copy Caption,
// Final Asset for the team, See Post and Approve Concept while one waits.
// The team moves a post's stage from its pill, as in the table (direct
// instruction). Today (direct instruction) goes to today's posts, else the
// latest day before with one. No comments here (direct instruction): they're
// on the post. The table's columns, views, Week and Calendar and selecting
// stay on a computer, and so do Ideas (no date to file them under). The
// table's Filters button (direct instruction, 6 Dec 2026), with all of its
// filters but Active/Archived (decided directly: archived posts stay on a
// computer).
export function MobileProject({
  creatives,
  delivery,
  isStaff,
  projectId,
  clientId,
  focusPostId,
  initialMonth,
}: {
  // The project's active posts.
  creatives: CreativeListRow[];
  delivery: "scheduled" | "continuous";
  isStaff: boolean;
  projectId: string;
  // For the Language filter's starred languages.
  clientId: string | null;
  // The post just come back from (?post=): its month, its card in view.
  focusPostId?: string | null;
  // A shared link's month (?month=, direct instruction).
  initialMonth?: string | null;
}) {
  const [anchor, setAnchor] = useState(() => {
    const d = initialMonth ? new Date(initialMonth) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [statusFilter, setStatusFilter] = useState<StatusKey[]>(ALL_STATUSES);
  const [showHidden, setShowHidden] = useState(false);
  const [languageFilter, setLanguageFilter] = useState<LanguageKey[]>(ALL_LANGUAGE_KEYS);
  // Its collections (phase262), by id: null is all of them.
  const [collectionFilter, setCollectionFilter] = useState<string[] | null>(null);
  const [platform, setPlatform] = useState<PlatformKey[] | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [formatFilter, setFormatFilter] = useState<ShapeKey[] | null>(null);
  // Every one on a planner; a Project's as on its table.
  const planner = delivery !== "continuous";
  const showFormat = useMemo(() => planner || hasNamedShape(creatives), [planner, creatives]);
  const [creativeFilter, setCreativeFilter] = useState<HasFilter>("all");
  const [copyFilter, setCopyFilter] = useState<HasFilter>("all");
  const filtersOn =
    statusFilter.length !== ALL_STATUSES.length ||
    languageFilter.length !== ALL_LANGUAGE_KEYS.length ||
    collectionFilter !== null ||
    platform !== null ||
    typeFilter !== "all" ||
    formatFilter !== null ||
    creativeFilter !== "all" ||
    copyFilter !== "all" ||
    showHidden;
  // The Timeline, as on a computer (direct instruction, 2 Jan 2027);
  // the tab keeps which it was on.
  const rememberMode = useProjectViewStore((s) => s.rememberMode);
  const [timeline, setTimeline] = useState(() => useProjectViewStore.getState().modes[projectId] === "timeline");
  const show = (on: boolean) => {
    setTimeline(on);
    rememberMode(projectId, on ? "timeline" : "table");
  };
  const router = useRouter();
  const dateOf = (c: CreativeListRow) => (delivery === "continuous" ? c.due_on : c.scheduled_at);

  // Posts on a status that hides them (phase143) aren't listed, unless
  // Show Hidden is ticked.
  const { data: hiddenStatuses } = useHiddenStatusIds();
  // Which posts have artwork and copy, looked up only while Creatives or
  // Copy is filtering; every post shows until it's known.
  const allIds = useMemo(() => creatives.map((c) => c.id), [creatives]);
  const { data: artwork } = useArtworkByCreative(creativeFilter !== "all" || timeline ? allIds : []);
  const { data: thumbnails } = useThumbnailsByCreative(timeline ? allIds : []);
  const { data: allCopies } = useCopyVersionsByCreative(copyFilter !== "all" ? allIds : []);
  const withCreative = useMemo(
    () => (creativeFilter !== "all" && artwork ? new Set(Object.keys(artwork).filter((id) => artwork[id])) : undefined),
    [creativeFilter, artwork],
  );
  const withCopy = useMemo(
    () => (copyFilter !== "all" && allCopies ? new Set(Object.keys(allCopies).filter((id) => allCopies[id]?.length)) : undefined),
    [copyFilter, allCopies],
  );
  // Every dated post the filters show, in date order.
  const dated = useMemo(
    () =>
      creatives
        .filter(
          (c) =>
            !isIdea(c) &&
            dateOf(c) &&
            matchesFilter(c, {
              statuses: statusFilter,
              platforms: platform,
              hidden: showHidden ? undefined : hiddenStatuses,
              languages: languageFilter,
              collections: collectionFilter,
              type: typeFilter,
              formats: formatFilter,
              creative: creativeFilter,
              copy: copyFilter,
              withCreative,
              withCopy,
            }),
        )
        .map((c) => ({ c, dt: new Date(delivery === "continuous" ? `${c.due_on}T00:00:00` : (c.scheduled_at as string)) }))
        .sort((a, b) => a.dt.getTime() - b.dt.getTime()),
    // dateOf reads only delivery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [creatives, delivery, statusFilter, platform, showHidden, hiddenStatuses, languageFilter, collectionFilter, typeFilter, formatFilter, creativeFilter, copyFilter, withCreative, withCopy],
  );
  // Back from a post's page (direct instruction): its month, its card
  // brought into view and lit (useFocusRow).
  const [focused, setFocused] = useState<string | null>(null);
  if (focusPostId && focusPostId !== focused) {
    setFocused(focusPostId);
    const at = dated.find(({ c }) => c.id === focusPostId)?.dt;
    if (at) setAnchor(new Date(at.getFullYear(), at.getMonth(), 1));
  }
  useFocusRow(focusPostId);
  const posts = useMemo(
    () =>
      dated
        .filter(({ dt }) => dt.getFullYear() === anchor.getFullYear() && dt.getMonth() === anchor.getMonth())
        .map(({ c }) => c),
    [dated, anchor],
  );
  const ids = useMemo(() => posts.map((c) => c.id), [posts]);
  const { data: copies } = useCopyVersionsByCreative(ids);
  const { data: assetLinks } = useAssetLinksByCreative(ids, isStaff);
  const { data: statuses } = useProjectStatuses(projectId, isStaff);
  // Approve Concept only for someone with approval rights here (phase232).
  const { data: iApprove } = useICanApprove(projectId);

  const step = (by: number) => setAnchor((a) => new Date(a.getFullYear(), a.getMonth() + by, 1));

  // Today: the first post on the latest day up to today, in its month;
  // with none before, this month from the top.
  const [goTo, setGoTo] = useState<{ id: string | null } | null>(null);
  const today = () => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const last = [...dated].reverse().find(({ dt }) => dt < end);
    const day = last && dated.find(({ dt }) => dt.toDateString() === last.dt.toDateString());
    const at = day ? day.dt : now;
    setAnchor(new Date(at.getFullYear(), at.getMonth(), 1));
    setGoTo({ id: day ? day.c.id : null });
  };
  const root = useRef<HTMLDivElement>(null);
  const went = useRef<typeof goTo>(null);
  useEffect(() => {
    if (!goTo || went.current === goTo) return;
    went.current = goTo;
    const card = goTo.id ? root.current?.querySelector(`[data-post="${goTo.id}"]`) : root.current;
    card?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [goTo, posts]);

  return (
    <div className="mproj" ref={root}>
      <div className="mproj-bar">
        <div className="mproj-month">
          <button type="button" className="m-arrow" aria-label="Previous month" onClick={() => step(-1)}>
            <svg viewBox="0 0 24 24">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <b>
            {MONTH_NAMES[anchor.getMonth()].slice(0, 3)} {anchor.getFullYear()}
          </b>
          <button type="button" className="m-arrow" aria-label="Next month" onClick={() => step(1)}>
            <svg viewBox="0 0 24 24">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
          <button type="button" className="mproj-today" onClick={today}>
            Today
          </button>
        </div>
        <FiltersMenu active={filtersOn}>
          <div className="filters-row">
            <span className="filters-k">Status</span>
            <StatusFilterMenu value={statusFilter} onChange={setStatusFilter} showHidden={showHidden} onShowHidden={isStaff ? setShowHidden : undefined} />
          </div>
          <div className="filters-row">
            <span className="filters-k">Language</span>
            <LanguageFilterMenu value={languageFilter} onChange={setLanguageFilter} clientId={clientId} />
          </div>
          <CollectionFilter posts={creatives} clientId={clientId} value={collectionFilter} onChange={setCollectionFilter} />
          {planner && (
            <div className="filters-row">
              <span className="filters-k">Platform</span>
              <TickFilterMenu name="Platform" options={PLATFORM_OPTIONS} value={platform} greyed={greyedPlatforms(formatFilter)} greyedWhy="None of its formats are ticked" onChange={setPlatform} />
            </div>
          )}
          {showFormat && (
            <div className="filters-row">
              <span className="filters-k">Format</span>
              <TickFilterMenu name="Format" options={SHAPE_OPTIONS} value={formatFilter} greyed={greyedShapes(platform)} greyedWhy="Not on any platform ticked" onChange={setFormatFilter} />
            </div>
          )}
          <div className="filters-row">
            <span className="filters-k">Media</span>
            <select className="sort" value={typeFilter} aria-label="Media" onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}>
              {TYPE_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div className="filters-row">
            <span className="filters-k">Creatives</span>
            <select className="sort" value={creativeFilter} aria-label="Creatives" onChange={(e) => setCreativeFilter(e.target.value as HasFilter)}>
              {HAS_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div className="filters-row">
            <span className="filters-k">Copy</span>
            <select className="sort" value={copyFilter} aria-label="Copy" onChange={(e) => setCopyFilter(e.target.value as HasFilter)}>
              {HAS_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </FiltersMenu>
        <div className="tray mproj-modes" role="group" aria-label="View">
          <button type="button" aria-pressed={!timeline} onClick={() => show(false)}>
            List
          </button>
          <button type="button" aria-pressed={timeline} onClick={() => show(true)}>
            Timeline
          </button>
        </div>
      </div>

      {posts.length === 0 && (
        <div className="empty">
          <b>No {itemWord(delivery).manyLower} in {MONTH_NAMES[anchor.getMonth()].slice(0, 3)}</b>
          <span>{filtersOn ? "Change the filters, or use the arrows to see another month." : "Use the arrows to see another month."}</span>
        </div>
      )}

      {timeline && posts.length > 0 && (
        <ProjectTimeline
          items={dated.filter(({ c }) => ids.includes(c.id))}
          posts={creatives}
          delivery={planner ? "scheduled" : "continuous"}
          month={anchor}
          statuses={isStaff ? statuses : undefined}
          artwork={artwork}
          thumbnails={thumbnails}
          team={isStaff}
          toToday={focusPostId ? null : 0}
          onOpen={({ c }) => router.push(`/creatives/${c.id}`)}
        />
      )}
      {!timeline && posts.map((c) => (
        <PostCard
          key={c.id}
          post={c}
          delivery={delivery}
          iApprove={!!iApprove}
          statuses={isStaff ? statuses : null}
          caption={copies?.[c.id]?.[0]?.caption?.trim() ? copies[c.id][0].caption! : null}
          stageText={
            c.exception
              ? exceptionLabel(c.exception)
              : ((isStaff ? statusOptions(statuses, c.stage).find((o) => o.id === c.status_id)?.text : undefined) ??
                `${c.stage}. ${stageLabel(c.stage, delivery)}`)
          }
          assetLink={isStaff ? (assetLinks?.[c.id] ?? null) : null}
        />
      ))}
    </div>
  );
}

// One post's card. Its caption is one line until See more opens the rest,
// offered only when there's more than fits.
function PostCard({
  post: c,
  delivery,
  statuses,
  caption,
  stageText,
  assetLink,
  iApprove,
}: {
  post: CreativeListRow;
  // Approval rights on the project (phase232).
  iApprove: boolean;
  delivery: "scheduled" | "continuous";
  // The project's statuses, for the team's pill; null for a client's.
  statuses: StageStatus[] | undefined | null;
  caption: string | null;
  stageText: string;
  assetLink: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const cap = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = cap.current;
    if (!el || open) return;
    const measure = () => setMore(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [caption, open]);

  return (
    <article className="mproj-card" data-post={c.id}>
      <div className="mproj-top">
        <span className="mproj-date">{publishDate(delivery, c.scheduled_at, c.due_on)}</span>
        {statuses !== null ? (
          <span className="mproj-stage">
            <StagePillMenu post={c} statuses={statuses} delivery={delivery} color={stageColor(c.stage, c.exception ?? null)} />
          </span>
        ) : (
          <span className="stg" style={{ background: stageColor(c.stage, c.exception ?? null) }}>
            {stageText}
          </span>
        )}
      </div>
      <b className="mproj-name">{c.name}</b>
      <span className="mproj-fmt">{formatsLabel(postFormats(c))}</span>
      {caption && (
        <>
          <p ref={cap} className={`mproj-cap${open ? " open" : ""}`}>
            {caption}
          </p>
          {(more || open) && (
            <button type="button" className="mproj-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? "See less" : "See more"}
            </button>
          )}
        </>
      )}
      <div className="mproj-acts">
        {/* As on the table (direct instruction): Copy is the team's, and a
            client has Add Feedback where they can comment (phase168). */}
        {caption && statuses !== null && <CopyCaptionChip caption={caption} label="Copy Caption" className="btn mpost-copy copybtn" />}
        {assetLink && <OpenAsset url={assetLink} className="mpost-asset" />}
        <Link className="btn mproj-see" href={`/creatives/${c.id}`}>
          See Post
        </Link>
        {statuses === null && !c.archived_at && (c.stage === 1 || c.stage === 4) && (
          <Link className="btn mproj-see" href={`/creatives/${c.id}?compose=1`}>
            Add Feedback
          </Link>
        )}
        {iApprove && canApproveConcept(c) && <ApproveConceptButton creativeId={c.id} />}
      </div>
    </article>
  );
}
