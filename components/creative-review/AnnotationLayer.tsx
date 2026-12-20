"use client";

import { useRef, useState } from "react";
import type { PinAnchor, RegionAnchor } from "@/lib/annotations";

export type ToolMode = "pin" | "region" | null;

interface PinMarker extends PinAnchor {
  commentId: string;
  // Its comment resolved: it stops glowing (direct instruction, 8 Dec 2026).
  resolved?: boolean;
}
interface RegionMarker extends RegionAnchor {
  commentId: string;
  resolved?: boolean;
}

// Coordinates are computed from getBoundingClientRect() at the moment of
// each event, and everything is rendered back out as a percentage of the
// same container — never a cached pixel value — so a window resize between
// dropping a pin and viewing it later can't put it in the wrong place.
// A pin dropped or an area drawn goes to the comments' own box (direct
// instruction): shown here as placed until its comment is posted.

export function AnnotationLayer({
  mode,
  pins,
  regions,
  nextNumber,
  highlightedCommentId,
  draft,
  onSelect,
  onPlace,
}: {
  mode: ToolMode;
  pins: PinMarker[];
  regions: RegionMarker[];
  nextNumber: number;
  highlightedCommentId: string | null;
  // The pin or area placed and not yet posted, when it's on this artwork.
  draft: PinAnchor | RegionAnchor | null;
  onSelect: (commentId: string) => void;
  onPlace: (anchor: PinAnchor | RegionAnchor) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  function normalise(clientX: number, clientY: number) {
    const rect = containerRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  }

  function handleClick(e: React.MouseEvent) {
    if (mode !== "pin") return;
    const { x, y } = normalise(e.clientX, e.clientY);
    onPlace({ type: "pin", x, y, n: nextNumber });
  }

  // Pointer events, so a finger draws an area as a mouse does (direct
  // instruction, 7 Dec 2026: Pin and Area on a phone too); the layer takes
  // the touch while drawing (touch-action), so the page doesn't scroll.
  function handleMouseDown(e: React.PointerEvent) {
    if (mode !== "region") return;
    // Kept to the layer while drawing; a pointer it can't hold (none
    // active) mustn't stop the drag.
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    dragStart.current = normalise(e.clientX, e.clientY);
  }

  function handleMouseMove(e: React.PointerEvent) {
    if (!dragStart.current) return;
    const p = normalise(e.clientX, e.clientY);
    setDragRect({
      x: Math.min(dragStart.current.x, p.x),
      y: Math.min(dragStart.current.y, p.y),
      w: Math.abs(p.x - dragStart.current.x),
      h: Math.abs(p.y - dragStart.current.y),
    });
  }

  function handleMouseUp() {
    // Big enough to mean it: 8px each way as seen (reported directly, 20 Dec
    // 2026: 2% of the artwork was more than a usual box on a web page many
    // screens long, so the area never came).
    const rect = containerRef.current?.getBoundingClientRect();
    const seen = dragRect && rect ? { w: dragRect.w * rect.width, h: dragRect.h * rect.height } : null;
    if (dragStart.current && dragRect && seen && seen.w > 8 && seen.h > 8) {
      onPlace({ type: "region", ...dragRect, n: nextNumber });
    }
    dragStart.current = null;
    setDragRect(null);
  }

  return (
    <div
      ref={containerRef}
      className={`annot-layer${mode ? " active" : ""}`}
      onClick={handleClick}
      onPointerDown={handleMouseDown}
      onPointerMove={handleMouseMove}
      onPointerUp={handleMouseUp}
      onPointerCancel={handleMouseUp}
    >
      {pins.map((p) => (
        <button
          key={p.commentId}
          type="button"
          className={`annot-pin${highlightedCommentId === p.commentId ? " act" : ""}${p.resolved ? "" : " open"}`}
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(p.commentId);
          }}
        >
          {p.n}
        </button>
      ))}

      {regions.map((r) => (
        <button
          key={r.commentId}
          type="button"
          className={`annot-region${highlightedCommentId === r.commentId ? " act" : ""}${r.resolved ? "" : " open"}`}
          style={{
            left: `${r.x * 100}%`,
            top: `${r.y * 100}%`,
            width: `${r.w * 100}%`,
            height: `${r.h * 100}%`,
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(r.commentId);
          }}
        >
          <span className="annot-n">{r.n}</span>
        </button>
      ))}

      {dragRect && (
        <div
          className="annot-region drawing"
          style={{
            left: `${dragRect.x * 100}%`,
            top: `${dragRect.y * 100}%`,
            width: `${dragRect.w * 100}%`,
            height: `${dragRect.h * 100}%`,
          }}
        />
      )}

      {draft?.type === "pin" && (
        <span className="annot-pin act" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}>
          {draft.n}
        </span>
      )}
      {draft?.type === "region" && (
        <span
          className="annot-region act drawing"
          style={{
            left: `${draft.x * 100}%`,
            top: `${draft.y * 100}%`,
            width: `${draft.w * 100}%`,
            height: `${draft.h * 100}%`,
          }}
        >
          <span className="annot-n">{draft.n}</span>
        </span>
      )}
    </div>
  );
}
