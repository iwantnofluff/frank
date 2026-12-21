"use client";

import { useEffect, useState } from "react";

// A project's own columns are as wide as their heading and their widest
// button, "Update VO (Italian)" say, so neither is cut off at the column's
// edge (reported directly, 21 Dec 2026: a 140px column cut "Add Text on
// Image (Italian)" in half). Never narrower than `min`. Measured in the
// app's own font, once it's loaded.

let measurer: CanvasRenderingContext2D | null = null;

// The table's heading (.tbl th): 13.2px, 700, 0.4px letter spacing, 9px
// padding each side; a little over for the border and the resize handle.
const HEAD_PX = 13.2;
const HEAD_TRACKING = 0.4;
const HEAD_ROOM = 9 * 2 + 8;
// The cell's button (.copychip / .tpending-btn): 10.4px, 600, 6px padding
// each side, a 9px arrow after a 3px gap; the cell's own padding round it.
const CHIP_PX = 10.4;
const CHIP_ROOM = 6 * 2 + 9 + 3 + 4;

export function useLabelColumnWidths(labels: string[], min: number): Record<string, number> {
  const key = [...new Set(labels)].sort().join("\u0000");
  const [measured, setMeasured] = useState<{ key: string; widths: Record<string, number> } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    document.fonts.ready.then(() => {
      measurer ??= document.createElement("canvas").getContext("2d");
      if (!live || !measurer) return;
      const body = getComputedStyle(document.body);
      const cellX = parseFloat(body.getPropertyValue("--d-cell-x")) || 9;
      const widths: Record<string, number> = {};
      for (const label of key.split("\u0000")) {
        measurer.font = `700 ${HEAD_PX}px ${body.fontFamily}`;
        const head = measurer.measureText(label).width + HEAD_TRACKING * label.length + HEAD_ROOM;
        measurer.font = `600 ${CHIP_PX}px ${body.fontFamily}`;
        const chip = measurer.measureText(`Update ${label}`).width + CHIP_ROOM + cellX * 2;
        widths[label] = Math.ceil(Math.max(head, chip));
      }
      setMeasured({ key, widths });
    });
    return () => {
      live = false;
    };
  }, [key]);
  const widths = key && measured?.key === key ? measured.widths : {};
  return Object.fromEntries(labels.map((l) => [l, Math.max(min, widths[l] ?? 0)]));
}
