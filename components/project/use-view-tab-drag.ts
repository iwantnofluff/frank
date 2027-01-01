"use client";

import { useState, type DragEvent } from "react";

// Dragging a project's view tabs into another order (phase231, decided
// directly 21 Dec 2026): anyone on the team, one order for everyone. Main
// stays first and isn't dragged, nor is a person's pinned view, which sits
// straight after Main for them alone. Dropped on a tab's left half it goes before it,
// on the right half after.
export function useViewTabDrag(ids: string[], onOrder: (ids: string[]) => void, enabled: boolean) {
  const [drag, setDrag] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; side: "before" | "after" } | null>(null);

  const sideOf = (e: DragEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? "before" : "after";
  };

  function finish() {
    setDrag(null);
    setDrop(null);
  }

  // The props for a view's tab; none for one that doesn't move.
  function tabProps(id: string, movable: boolean) {
    if (!enabled || !movable) return {};
    return {
      draggable: true,
      "data-drag": drag === id ? "dragging" : drop?.id === id && drag !== id ? `drop-${drop.side}` : undefined,
      onDragStart: (e: DragEvent<HTMLElement>) => {
        e.dataTransfer.effectAllowed = "move";
        // Firefox starts a drag only with something set.
        e.dataTransfer.setData("text/plain", id);
        setDrag(id);
      },
      onDragOver: (e: DragEvent<HTMLElement>) => {
        if (!drag || drag === id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        const side = sideOf(e);
        if (drop?.id !== id || drop.side !== side) setDrop({ id, side });
      },
      onDrop: (e: DragEvent<HTMLElement>) => {
        e.preventDefault();
        if (drag && drag !== id) {
          const side = sideOf(e);
          const rest = ids.filter((x) => x !== drag);
          const at = rest.indexOf(id) + (side === "after" ? 1 : 0);
          const next = [...rest.slice(0, at), drag, ...rest.slice(at)];
          if (next.some((x, i) => x !== ids[i])) onOrder(next);
        }
        finish();
      },
      onDragEnd: finish,
    };
  }

  return { tabProps };
}
