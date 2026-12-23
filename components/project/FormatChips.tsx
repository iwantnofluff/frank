"use client";

import { useEffect, useState } from "react";
import { formatById, formatKind, sizeLabel, type FormatSizes } from "@/lib/formats";

const KIND_LABELS = { video: "Video", static: "Static", both: "Video or Static" } as const;

// The pill's text size and side padding, as .fmtchip in globals.css: the
// Status pill's (direct instruction: to match the other pills).
const CHIP_FONT_PX = 10.4;
const CHIP_PAD_X = 6;

// A post's formats, each coloured by what it is (direct instruction, 3 Dec
// 2026): Frank's green for video, rust for static, orange for a Story
// that can be either. In the tables' Format column and on the calendar.
export function FormatChips({
  ids,
  small = false,
  sizes,
  wrap = false,
}: {
  ids: string[];
  small?: boolean;
  sizes?: FormatSizes | null;
  // A chip longer than its line breaks onto the next as one pill, cut
  // square where it breaks (the Board, direct instruction, 13 Dec 2026);
  // one that fits moves down whole.
  wrap?: boolean;
}) {
  // A size other than the format's default, under its chip (direct
  // instruction, 9 Dec 2026: every field in the post's window is in the
  // table). Only those are saved, so the rest are at their default.
  const sized = !!sizes && ids.some((id) => sizes[id]);
  return (
    <span className={`fmtchips${small ? " sm" : ""}${sized ? " sized" : ""}${wrap ? " wrap" : ""}`}>
      {ids.map((id) => {
        const kind = formatKind(id);
        const chip = (
          <span key={id} className={`fmtchip ${kind}`} title={KIND_LABELS[kind]}>
            {wrap ? <span>{formatById(id)?.label ?? id}</span> : (formatById(id)?.label ?? id)}
          </span>
        );
        const size = sizes?.[id];
        return size ? (
          <span key={id} className="fmtsized">
            {chip}
            <span className="fmtsize">{sizeLabel(size)}</span>
          </span>
        ) : (
          chip
        );
      })}
    </span>
  );
}

let measurer: CanvasRenderingContext2D | null = null;

// How wide the Format column needs to be for the longest format among
// these (direct instruction: widen it for a long name), measured in the
// pill's own font once it's loaded, plus the pill's and the cell's padding
// (the density's, which Comfortable changes). 0 until measured, or with
// none.
export function useFormatColumnWidth(ids: string[]): number {
  const key = [...new Set(ids)].sort().join(",");
  // Kept with the formats it was measured for, so a change of formats
  // reads 0 until measured again.
  const [measured, setMeasured] = useState<{ key: string; width: number } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    document.fonts.ready.then(() => {
      measurer ??= document.createElement("canvas").getContext("2d");
      if (!live || !measurer) return;
      const body = getComputedStyle(document.body);
      measurer.font = `500 ${CHIP_FONT_PX}px ${body.fontFamily}`;
      const cellX = parseFloat(body.getPropertyValue("--d-cell-x")) || 9;
      // The page's letter spacing, which the canvas doesn't add.
      const spacing = parseFloat(body.letterSpacing) || 0;
      const widest = Math.max(
        ...key.split(",").map((id) => {
          const label = formatById(id)?.label ?? id;
          return measurer!.measureText(label).width + label.length * spacing;
        }),
      );
      // A few pixels over, for the border and rounding.
      setMeasured({ key, width: Math.ceil(widest + CHIP_PAD_X * 2 + cellX * 2 + 4) });
    });
    return () => {
      live = false;
    };
  }, [key]);
  return key && measured?.key === key ? measured.width : 0;
}
