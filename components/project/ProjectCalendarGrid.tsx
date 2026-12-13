"use client";

import { matchesFilter, type PostFilter } from "@/lib/post-filters";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CreativeListRow } from "@/hooks/use-creatives";
import { stageColor } from "@/lib/stage-labels";
import { getMonthGridDays, dateKey } from "@/lib/calendar-weeks";
import { CreativePreviewPopover } from "@/components/project/CreativePreviewPopover";
import { PostThumb } from "@/components/project/PostThumb";
import { useQueryClient } from "@tanstack/react-query";
import { prefetchArtwork } from "@/hooks/use-asset-signed-url";
import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { FormatChips } from "@/components/project/FormatChips";
import { postFormats } from "@/lib/formats";
import { postStatusText, type StatusLike } from "@/lib/project-statuses";

const DAY_ABBR = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_PER_CELL = 3;

// Ports frank-prototype.html's "Calendar" mode (renderCal()'s calendar
// branch) — a real month grid, not the Month-mode table. "+N more"
// expands the cell in place rather than the prototype's floating
// #daypop, a small simplification.
export function ProjectCalendarGrid({
  year,
  month,
  creatives,
  filter,
  statuses,
  artwork,
  thumbnails,
}: {
  year: number;
  month: number;
  creatives: CreativeListRow[];
  // The table's status and platform filters (lib/post-filters.ts).
  filter: PostFilter;
  // The project's statuses, for each post's (the team's; a client sees the
  // stage, as in the table).
  statuses?: StatusLike[];
  // Each post's latest artwork and video thumbnail, the table's own, for
  // the small picture beside it (direct instruction, 12 Dec 2026).
  artwork?: Record<string, PostArtwork>;
  thumbnails?: Record<string, ThumbnailAsset>;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const today = useMemo(() => new Date(), []);
  const todayKey = dateKey(today);

  const byDay = useMemo(() => {
    const map = new Map<string, { c: CreativeListRow; dt: Date }[]>();
    for (const c of creatives) {
      if (!c.scheduled_at) continue;
      if (!matchesFilter(c, filter)) continue;
      const dt = new Date(c.scheduled_at);
      const key = dateKey(dt);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({ c, dt });
    }
    for (const list of map.values()) list.sort((a, b) => a.dt.getTime() - b.dt.getTime());
    return map;
  }, [creatives, filter]);

  const days = useMemo(() => getMonthGridDays(year, month), [year, month]);

  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<{ creative: CreativeListRow; rect: DOMRect } | null>(null);
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleEnter(creative: CreativeListRow, target: HTMLElement) {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    // Its picture fetched while the preview waits to open (12 Dec 2026).
    prefetchArtwork(queryClient, (thumbnails?.[creative.id] ?? artwork?.[creative.id]?.first)?.storage_key);
    const rect = target.getBoundingClientRect();
    hoverTimeout.current = setTimeout(() => setHover({ creative, rect }), 200);
  }
  // Delayed, and cancellable by the popover's own mouseenter (see the
  // <CreativePreviewPopover> below) — same "hold while hovered" fix as
  // ProjectCalendarTable's identical pair.
  function scheduleHide() {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    hoverTimeout.current = setTimeout(() => setHover(null), 200);
  }
  function cancelHide() {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
  }

  return (
    <>
      <div className="calhead">
        {DAY_ABBR.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="calgrid">
        {days.map((dt) => {
          const key = dateKey(dt);
          const items = byDay.get(key) ?? [];
          const out = dt.getMonth() !== month;
          const isToday = key === todayKey;
          const weekend = [5, 6].includes((dt.getDay() + 6) % 7);
          const expanded = expandedDays.has(key);
          const shown = expanded ? items : items.slice(0, MAX_PER_CELL);
          return (
            <div
              key={key}
              className={`cell${out ? " out" : ""}${isToday ? " today" : ""}${weekend && !out ? " wknd" : ""}`}
            >
              <span className="dnum">{dt.getDate()}</span>
              {shown.map(({ c }) => {
                const color = stageColor(c.stage, c.exception);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="ev"
                    onMouseEnter={(e) => handleEnter(c, e.currentTarget)}
                    onMouseLeave={scheduleHide}
                    onClick={() => router.push(`/creatives/${c.id}`)}
                  >
                    {/* No colour bar before the name (direct instruction, 13
                        Dec 2026): the status pill below says the stage. */}
                    {/* Every post's, grey with none yet (13 Dec 2026). */}
                    <PostThumb className="eart" artwork={artwork?.[c.id]} thumbnail={thumbnails?.[c.id]} emptyIcon={!!artwork} format={c.format} sizes={c.sizes} removed={!!c.artwork_removed_at} />
                    <span className="ebody">
                      <span className="et">{c.name}</span>
                      {/* Its formats, coloured (direct instruction); no time
                          (direct instruction, 3 Dec 2026). */}
                      {postFormats(c).length > 0 && (
                        <span className="erow">
                          <FormatChips ids={postFormats(c)} small />
                        </span>
                      )}
                    </span>
                    {/* Its status on a line of its own at the foot, from the
                        left edge, not beside the bar (direct instruction, 3
                        Dec 2026), as its pill says it. */}
                    <span className="estat">
                      <span className="stg" style={{ background: color }}>
                        {postStatusText(c, statuses, "scheduled")}
                      </span>
                    </span>
                  </button>
                );
              })}
              {items.length > MAX_PER_CELL && !expanded && (
                <button
                  type="button"
                  className="more"
                  onClick={() => setExpandedDays((prev) => new Set(prev).add(key))}
                >
                  +{items.length - MAX_PER_CELL} more
                </button>
              )}
            </div>
          );
        })}
      </div>
      {hover && (
        <CreativePreviewPopover
          creative={hover.creative}
          anchorRect={hover.rect}
          hint={artwork && thumbnails ? { artwork: artwork[hover.creative.id], thumbnail: thumbnails[hover.creative.id] } : undefined}
          onMouseEnter={cancelHide}
          onMouseLeave={scheduleHide}
        />
      )}
    </>
  );
}
