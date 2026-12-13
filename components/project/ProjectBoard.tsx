"use client";

import { useRef, useState } from "react";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useAgencySettings } from "@/hooks/use-agency-settings";
import { createPortal } from "react-dom";
import type { CreativeListRow } from "@/hooks/use-creatives";
import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { PostThumb } from "@/components/project/PostThumb";
import { CommentCount } from "@/components/review/CommentCount";
import { useCommentCounts } from "@/hooks/use-comment-counts";
import { useStagePick } from "@/components/project/StagePillMenu";
import { IDEA, STAGE_COUNT, exceptionLabel, isIdea, stageColor, stageInk, stageLabel } from "@/lib/stage-labels";
import { isOverdue, isPastDue } from "@/lib/post-live";
import { statusOptions, type StatusLike } from "@/lib/project-statuses";
import { postFormats } from "@/lib/formats";
import { FormatChips } from "@/components/project/FormatChips";

// A project's Board (decided directly, 12 Dec 2026): the posts the Table
// shows for its month, Filters and view, in a column for each stage, Idea
// to Live, each stage's statuses as headings inside its column. The
// team's only. A card dragged to another column, or to a status's heading,
// moves as its status pill would (useStagePick: out of Concept asks to
// approve the Concept first). An Idea has no date: it stays in Idea until
// it's given one, so that column takes no cards and its own don't move.
// Only the stages the status filter shows have a column, and a status
// whose posts the filter hides (Cancel, unless Show Hidden) has no heading
// (direct instruction, 12 Dec 2026). Clicking a card opens it as its row does; pointing at one
// shows it in its phone, as the table's Creative column does (direct
// instruction, 12 Dec 2026), the empty phone with no artwork yet (13 Dec).

type Item = { c: CreativeListRow; dt: Date | null };

export function ProjectBoard({
  items,
  statuses,
  delivery,
  artwork,
  thumbnails,
  onOpen,
  onHover,
  onHoverEnd,
  shown,
  hidden,
}: {
  items: Item[];
  statuses: StatusLike[] | undefined;
  delivery: "scheduled" | "continuous";
  artwork: Record<string, PostArtwork> | undefined;
  thumbnails: Record<string, ThumbnailAsset> | undefined;
  onOpen: (item: Item) => void;
  // The table's own preview (CreativePreviewPopover), held as its cell's is.
  onHover: (c: CreativeListRow, target: HTMLElement) => void;
  onHoverEnd: () => void;
  // The status filter's stages ("idea", "1"…"6"), and the statuses it hides.
  shown: readonly string[];
  hidden: ReadonlySet<string> | undefined;
}) {
  const pick = useStagePick(null);
  // Its columns as wide as the workspace chose (phase220).
  const { data: agency } = useMyAgency();
  const { data: settings } = useAgencySettings(agency?.agencyId);
  const width = settings?.board_width ?? "default";
  // "Scroll for more" by the pointer, as the post page's ScrollHint is
  // (direct instruction, 13 Dec 2026): over a heading or the board's blank
  // space, when there are columns off to a side; gone once it's scrolled,
  // until the pointer comes back.
  const tip = useRef<HTMLSpanElement>(null);
  const [tipAt, setTipAt] = useState<{ x: number; y: number } | null>(null);
  const scrolled = useRef(false);
  const pointer = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const t = e.target as Element;
    const want = !scrolled.current && !dragId && (t === el || !!t.closest(".board-h")) && el.scrollWidth > el.clientWidth + 1;
    if (!want) {
      if (tipAt) setTipAt(null);
    } else if (!tipAt) setTipAt({ x: e.clientX, y: e.clientY });
    else if (tip.current) tip.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
  };
  const { data: commentCounts } = useCommentCounts(items.map((i) => i.c.id));
  const [dragId, setDragId] = useState<string | null>(null);
  // Where a dragged card would land: a column ("3") or a status ("3:<id>").
  const [over, setOver] = useState<string | null>(null);
  const dragged = dragId ? items.find((i) => i.c.id === dragId)?.c : undefined;

  const ideas = items.filter((i) => isIdea(i.c));
  const dated = items.filter((i) => !isIdea(i.c));

  const drop = (key: string, text: string) => {
    setOver(null);
    setDragId(null);
    if (!dragged) return;
    const [s, statusId] = key.split(":");
    if (Number(s) === dragged.stage && (statusId ?? null) === (dragged.status_id ?? null)) return;
    pick.go(key, text, dragged);
  };
  // A target's drag handlers: the card dragged, over it, and dropped on it.
  const target = (key: string, text: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!dragged) return;
      e.preventDefault();
      e.stopPropagation();
      if (over !== key) setOver(key);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      drop(key, text);
    },
  });

  const card = (item: Item, movable: boolean) => (
    <BoardCard
      key={item.c.id}
      item={item}
      // Late, as the table's date is red (direct instruction, 13 Dec 2026):
      // a planner's post past its planned date and not live; Other
      // Content's past its due date and not approved.
      late={delivery === "continuous" ? isPastDue(item.c) : isOverdue(item.c)}
      artwork={artwork?.[item.c.id]}
      // The "No artwork yet" picture in an empty phone, once it's known
      // there's none, as the Calendar's.
      artworkKnown={!!artwork}
      thumbnail={thumbnails?.[item.c.id]}
      comments={commentCounts?.[item.c.id] ?? 0}
      dragging={dragId === item.c.id}
      movable={movable && !item.c.archived_at}
      onDragStart={() => {
        onHoverEnd();
        setDragId(item.c.id);
      }}
      onDragEnd={() => {
        setDragId(null);
        setOver(null);
      }}
      onOpen={() => onOpen(item)}
      onHover={(el) => !dragId && onHover(item.c, el)}
      onHoverEnd={onHoverEnd}
    />
  );

  return (
    <div
      className={`board w-${width}`}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
      onMouseMove={pointer}
      onMouseLeave={() => {
        scrolled.current = false;
        setTipAt(null);
      }}
      onScroll={() => {
        scrolled.current = true;
        setTipAt(null);
      }}
    >
      {!shown.length && <p className="board-none">No statuses shown. Choose some in Filters.</p>}
      {shown.includes("idea") && (
        <section className="board-col" aria-label={`0. ${IDEA.label}, ${ideas.length}`}>
          <header className="board-h" style={stageHead(IDEA.color, IDEA.ink)}>
            <i style={{ background: IDEA.color }} />
            <b>0. {IDEA.label}</b>
            <span>{ideas.length}</span>
          </header>
          <div className="board-b">
            {ideas.map((i) => card(i, false))}
            {!ideas.length && <p className="board-none">No ideas</p>}
          </div>
        </section>
      )}
      {Array.from({ length: STAGE_COUNT }, (_, n) => n + 1).filter((stage) => shown.includes(String(stage))).map((stage) => {
        const inStage = dated.filter((i) => i.c.stage === stage);
        const options = statusOptions(statuses, stage).filter((o) => !hidden?.has(o.id));
        const name = `${stage}. ${stageLabel(stage, delivery)}`;
        // Under the stage's own heading: any with no status, or one no
        // longer among the stage's (a hidden status's never get here: the
        // filter has taken them out).
        const loose = inStage.filter((i) => !i.c.status_id || !options.some((o) => o.id === i.c.status_id));
        return (
          <section
            key={stage}
            className={`board-col${over === String(stage) ? " over" : ""}`}
            aria-label={`${name}, ${inStage.length}`}
            {...target(String(stage), name)}
          >
            <header className="board-h" style={stageHead(stageColor(stage, null), stageInk(stage, null))}>
              <i style={{ background: stageColor(stage, null) }} />
              <b>{name}</b>
              <span>{inStage.length}</span>
            </header>
            <div className="board-b">
              {loose.map((i) => card(i, true))}
              {options.map((o) => {
                const key = `${stage}:${o.id}`;
                const mine = inStage.filter((i) => i.c.status_id === o.id);
                return (
                  <div key={o.id} className={`board-st${over === key ? " over" : ""}`} {...target(key, o.text)}>
                    <div className="board-sth">
                      {/* As its pill elsewhere (direct instruction, 13 Dec
                          2026). */}
                      <span className="stg-w">
                        <span className="stg" style={{ background: stageColor(stage, null) }}>
                          {o.text}
                        </span>
                      </span>
                      <span>{mine.length}</span>
                    </div>
                    {mine.map((i) => card(i, true))}
                  </div>
                );
              })}
              {!inStage.length && !options.length && <p className="board-none">Nothing here</p>}
            </div>
          </section>
        );
      })}
      {pick.error && <p className="autherr board-err">{(pick.error as Error).message}</p>}
      {pick.dialog}
      {tipAt &&
        createPortal(
          <span
            ref={tip}
            className="scrollhint-tip"
            aria-hidden="true"
            style={{ transform: `translate(${tipAt.x + 14}px, ${tipAt.y + 16}px)` }}
          >
            Scroll
            <svg viewBox="0 0 24 24">
              <path d="M5 12h14M9 8l-4 4 4 4M15 8l4 4-4 4" />
            </svg>
            for more
          </span>,
          document.body,
        )}
    </div>
  );
}

function BoardCard({
  item,
  late,
  artwork,
  artworkKnown,
  thumbnail,
  comments,
  dragging,
  movable,
  onDragStart,
  onDragEnd,
  onOpen,
  onHover,
  onHoverEnd,
}: {
  item: Item;
  late: boolean;
  artwork: PostArtwork | undefined;
  artworkKnown: boolean;
  thumbnail: ThumbnailAsset | undefined;
  comments: number;
  dragging: boolean;
  movable: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onOpen: () => void;
  onHover: (target: HTMLElement) => void;
  onHoverEnd: () => void;
}) {
  const { c, dt } = item;
  const formats = postFormats(c);
  return (
    <button
      type="button"
      className={`board-card${dragging ? " dragging" : ""}${c.archived_at ? " archived" : ""}${late ? " late" : ""}`}
      draggable={movable}
      // Back from its post, found and lit as a table row is (useFocusRow;
      // direct instruction, 13 Dec 2026).
      data-post={c.id}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", c.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      // Every card, with artwork or not, as the Calendar's (reported
      // directly, 13 Dec 2026: one without showed nothing).
      onMouseEnter={(e) => onHover(e.currentTarget)}
      onMouseLeave={onHoverEnd}
      title={movable ? "Open it, or drag it to another stage" : undefined}
    >
      <PostThumb className="board-art" artwork={artwork} thumbnail={thumbnail} emptyIcon={artworkKnown} format={c.format} sizes={c.sizes} removed={!!c.artwork_removed_at} />
      <span className="board-t">
        <b>{c.name}</b>
        <span className="board-m">
          <span className="board-date">{dt ? dt.toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "No date"}</span>
        </span>
        {/* Its post types as their pills, as in the Table (direct
            instruction, 13 Dec 2026). */}
        {formats.length > 0 && <FormatChips ids={formats} wrap />}
        {/* Its comments, under the post type (direct instruction, 13 Dec
            2026); nothing when it has none. */}
        <CommentCount n={comments} />
        {c.exception && <span className="board-ex">{exceptionLabel(c.exception)}</span>}
      </span>
    </button>
  );
}

// A column's heading in a pale shade of its stage's colour, its words in
// the stage's own darker ink (direct instruction, 13 Dec 2026).
function stageHead(color: string, ink: string): React.CSSProperties {
  return { "--stage": color, "--stage-ink": ink } as React.CSSProperties;
}
