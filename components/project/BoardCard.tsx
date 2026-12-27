"use client";

import Link from "next/link";
import type { CreativeListRow } from "@/hooks/use-creatives";
import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { FormatChips } from "@/components/project/FormatChips";
import { PostThumb } from "@/components/project/PostThumb";
import { CommentCount } from "@/components/review/CommentCount";
import { postFormats } from "@/lib/formats";
import { exceptionLabel } from "@/lib/stage-labels";

interface Props {
  post: Pick<CreativeListRow, "id" | "name" | "format" | "formats" | "sizes" | "archived_at" | "artwork_removed_at" | "exception">;
  // Under its name: its date, or on the Dashboard its client.
  meta: string;
  // Its status as the Table's pill, to read; on the Board its column says it.
  status?: { text: string; color: string };
  late: boolean;
  artwork: PostArtwork | undefined;
  artworkKnown: boolean;
  thumbnail: ThumbnailAsset | undefined;
  comments: number;
  onHover: (target: HTMLElement) => void;
  onHoverEnd: () => void;
}

// A post as the Board draws it: a link to it (the Dashboard's Going Live,
// direct instruction, 27 Dec 2026), or the Board's own, which can be dragged.
export function BoardCard({
  href,
  dragging = false,
  movable = false,
  onDragStart,
  onDragEnd,
  onOpen,
  ...props
}: Props & {
  href?: string;
  dragging?: boolean;
  movable?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onOpen: () => void;
}) {
  const { post: c, late, onHover, onHoverEnd } = props;
  const className = `board-card${dragging ? " dragging" : ""}${c.archived_at ? " archived" : ""}${late ? " late" : ""}`;
  // Every card, with artwork or not, as the Calendar's (reported directly,
  // 13 Dec 2026: one without showed nothing).
  const pointing = { onMouseEnter: (e: React.MouseEvent<HTMLElement>) => onHover(e.currentTarget), onMouseLeave: onHoverEnd };
  if (href)
    return (
      <Link href={href} prefetch={false} className={className} onClick={onOpen} {...pointing}>
        <Inside {...props} />
      </Link>
    );
  return (
    <button
      type="button"
      className={className}
      draggable={movable}
      // Back from its post, found and lit as a table row is (useFocusRow;
      // direct instruction, 13 Dec 2026).
      data-post={c.id}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", c.id);
        onDragStart?.();
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      title={movable ? "Open it, or drag it to another stage" : undefined}
      {...pointing}
    >
      <Inside {...props} />
    </button>
  );
}

function Inside({ post: c, meta, status, artwork, artworkKnown, thumbnail, comments }: Props) {
  const formats = postFormats(c);
  return (
    <>
      <PostThumb className="board-art" artwork={artwork} thumbnail={thumbnail} emptyIcon={artworkKnown} format={c.format} sizes={c.sizes} removed={!!c.artwork_removed_at} />
      <span className="board-t">
        <b>{c.name}</b>
        <span className="board-m">
          <span className="board-date">{meta}</span>
        </span>
        {status && (
          <span className="stg" style={{ background: status.color }}>
            {status.text}
          </span>
        )}
        {/* Its post types as their pills, as in the Table (direct
            instruction, 13 Dec 2026). */}
        {formats.length > 0 && <FormatChips ids={formats} wrap />}
        {/* Its comments, under the post type (direct instruction, 13 Dec
            2026); nothing when it has none. */}
        <CommentCount n={comments} />
        {/* The pill says it, where there is one. */}
        {c.exception && !status && <span className="board-ex">{exceptionLabel(c.exception)}</span>}
      </span>
    </>
  );
}
