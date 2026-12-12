"use client";

import { useState } from "react";
import type { CreativeListRow } from "@/hooks/use-creatives";
import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { useArtworkThumbUrl } from "@/hooks/use-asset-signed-url";
import { useStagePick } from "@/components/project/StagePillMenu";
import { IDEA, STAGE_COUNT, exceptionLabel, isIdea, stageColor, stageLabel } from "@/lib/stage-labels";
import { statusOptions, type StatusLike } from "@/lib/project-statuses";
import { formatsLabel, postFormats } from "@/lib/formats";

// A project's Board (decided directly, 12 Dec 2026): the posts the Table
// shows for its month, Filters and view, in a column for each stage, Idea
// to Live, each stage's statuses as headings inside its column. The
// team's only. A card dragged to another column, or to a status's heading,
// moves as its status pill would (useStagePick: out of Concept asks to
// approve the Concept first). An Idea has no date: it stays in Idea until
// it's given one, so that column takes no cards and its own don't move.
// Only the stages the status filter shows have a column, and a status
// whose posts the filter hides (Cancel, unless Show Hidden) has no heading
// (direct instruction, 12 Dec 2026). Clicking a card opens it as its row does; pointing at one with artwork
// shows it in its phone, as the table's Creative column does (direct
// instruction, 12 Dec 2026).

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
      artwork={artwork?.[item.c.id]}
      thumbnail={thumbnails?.[item.c.id]}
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
    <div className="board" onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}>
      {!shown.length && <p className="board-none">No statuses shown. Choose some in Filters.</p>}
      {shown.includes("idea") && (
        <section className="board-col" aria-label={`0. ${IDEA.label}, ${ideas.length}`}>
          <header className="board-h">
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
            <header className="board-h">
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
                      {o.text}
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
    </div>
  );
}

function BoardCard({
  item,
  artwork,
  thumbnail,
  dragging,
  movable,
  onDragStart,
  onDragEnd,
  onOpen,
  onHover,
  onHoverEnd,
}: {
  item: Item;
  artwork: PostArtwork | undefined;
  thumbnail: ThumbnailAsset | undefined;
  dragging: boolean;
  movable: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onOpen: () => void;
  onHover: (target: HTMLElement) => void;
  onHoverEnd: () => void;
}) {
  const { c, dt } = item;
  const shown = thumbnail ?? artwork?.first;
  const video = !thumbnail && !!artwork?.first.mime_type.startsWith("video/");
  const { data: url } = useArtworkThumbUrl(shown?.storage_key);
  const formats = postFormats(c);
  return (
    <button
      type="button"
      className={`board-card${dragging ? " dragging" : ""}${c.archived_at ? " archived" : ""}`}
      draggable={movable}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", c.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      onMouseEnter={artwork ? (e) => onHover(e.currentTarget) : undefined}
      onMouseLeave={artwork ? onHoverEnd : undefined}
      title={movable ? "Open it, or drag it to another stage" : undefined}
    >
      <span className="board-art" aria-hidden="true">
        {url &&
          (video ? (
            <video src={`${url}#t=0.1`} muted playsInline preload="metadata" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL
            <img src={url} alt="" loading="lazy" draggable={false} />
          ))}
      </span>
      <span className="board-t">
        <b>{c.name}</b>
        <span className="board-m">
          {dt ? dt.toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "No date"}
          {formats.length > 0 && ` · ${formatsLabel(formats)}`}
        </span>
        {c.team.length > 0 && <span className="board-m">{c.team.map((t) => t.name.split(" ")[0]).join(", ")}</span>}
        {c.exception && <span className="board-ex">{exceptionLabel(c.exception)}</span>}
      </span>
    </button>
  );
}
