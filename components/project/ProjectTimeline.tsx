"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CreativeListRow } from "@/hooks/use-creatives";
import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { FormatChips } from "@/components/project/FormatChips";
import { useScrollTip } from "@/hooks/use-scroll-tip";
import { PostThumb } from "@/components/project/PostThumb";
import { postFormats } from "@/lib/formats";
import { postStatusText, type StatusLike } from "@/lib/project-statuses";
import { isOverdue, isPastDue } from "@/lib/post-live";
import { IDEA, isIdea, stageColor } from "@/lib/stage-labels";
import { isCancelled } from "@/lib/client-report";
import { dateKey, timeOf } from "@/lib/calendar-weeks";
import { SHOWN_VERSIONS, fanOut, timelineDays, type Fan } from "@/lib/timeline";

// A Project's Timeline (direct instruction, 2 Jan 2027, from a sketch): the
// month the Table shows, its days with something due one under another on a
// line, each day's posts side by side under its date, a little in from it. Every
// creative with more than one version has two plain cards behind it. Pointing at it shows the latest in
// the table's preview. With more than one version, a click (or tap) opens
// them (direct instruction; it was the hover, which got in the way of going
// from one to the next): the oldest stays where it is and the newer ones
// slide out to its right, till closed, scrolling sideways when they'd run
// past the row's end; a click on any opens the post.
//
// A planner's too (direct instruction, 2 Jan 2027): by Planned Date, a day's
// posts in the order they go out with their times, late by the planner's own
// rule, and three days or more with nothing planned said, to the team.

type Item = { c: CreativeListRow; dt: Date | null };
export type TimelineHover = (c: CreativeListRow, version: number | null, around: DOMRect, now?: boolean) => void;

// Round the cards once they're out, for an outline to show whole.
const PAD = 10;
// How far the cards behind reach, pointed at (.tl-behind).
const BEHIND = 16;
// From the last one out to Close Versions.
const CLOSE_GAP = 16;
// A deliberate move, in pixels.
const MOVED = 8;
// The last of six to set off, and its slide (.tl-card).
const SLIDE_MS = 720;

export function ProjectTimeline({
  items,
  posts,
  delivery,
  month,
  statuses,
  artwork,
  thumbnails,
  previewing = null,
  team = false,
  toToday,
  onHover,
  onHoverEnd,
  onOpen,
}: {
  // In date order; those with no date at the end.
  items: Item[];
  // Every one there is, the filters' or not: what a day has on it.
  posts: CreativeListRow[];
  delivery: "scheduled" | "continuous";
  month: Date;
  statuses: (StatusLike & { hides_post?: boolean })[] | undefined;
  artwork: Record<string, PostArtwork> | undefined;
  thumbnails: Record<string, ThumbnailAsset> | undefined;
  // The post whose preview is open: the version it shows is outlined.
  previewing?: string | null;
  // What's overdue is the team's to see.
  team?: boolean;
  // Opens at today (direct instruction), and again each time this changes;
  // null when it's to open on a post instead.
  toToday: number | null;
  // None on a phone.
  onHover?: TimelineHover;
  onHoverEnd?: () => void;
  onOpen: (item: Item) => void;
}) {
  const [now] = useState(() => new Date());
  const planner = delivery === "scheduled";
  const taken = useMemo(() => {
    const off = (c: CreativeListRow) => {
      const own = statuses?.find((s) => s.id === c.status_id);
      return !!c.archived_at || isCancelled(c.stage, own && { label: own.label, hides_post: !!own.hides_post });
    };
    const on = posts.filter((c) => !off(c)).map((c) => (planner ? c.scheduled_at : c.due_on && `${c.due_on}T00:00:00`));
    return new Set(on.flatMap((at) => (at ? [dateKey(new Date(at))] : [])));
  }, [posts, planner, statuses]);
  const { days, undated } = timelineDays(items, month, now, planner ? taken : undefined);
  // A day's posts by name: a due date has no time, and they'd otherwise
  // change places as they're edited. A planner's by time first.
  const inOrder = (list: Item[]) => [...list].sort((a, b) => (planner && a.dt && b.dt ? a.dt.getTime() - b.dt.getTime() : 0) || a.c.name.localeCompare(b.c.name, undefined, { numeric: true, sensitivity: "base" }));
  // Once the pictures are known, so what's above has its height.
  const root = useRef<HTMLDivElement>(null);
  const went = useRef<number | null>(null);
  const known = !!artwork;
  useEffect(() => {
    if (toToday === null || !known || went.current === toToday) return;
    went.current = toToday;
    const at = root.current?.querySelector(".tl-day.today");
    // Left alone when it's in sight already: in its box on a computer, which
    // scrolls under the view's own buttons, or on the phone's page.
    if (!at) return;
    const { top } = at.getBoundingClientRect();
    const from = root.current?.closest(".inplace")?.getBoundingClientRect().top ?? 0;
    if (top < from || top > window.innerHeight * 0.6) at.scrollIntoView({ block: "start" });
  }, [toToday, known]);
  const post = (item: Item) => (
    <TimelinePost
      key={item.c.id}
      item={item}
      delivery={delivery}
      statuses={statuses}
      artwork={artwork?.[item.c.id]}
      artworkKnown={!!artwork}
      thumbnail={thumbnails?.[item.c.id]}
      previewed={previewing === item.c.id}
      late={team && !item.c.archived_at && (planner ? isOverdue : isPastDue)(item.c, now.getTime())}
      onHover={onHover}
      onHoverEnd={onHoverEnd}
      onOpen={() => onOpen(item)}
    />
  );
  return (
    <div className="timeline" ref={root}>
      {days.map(({ date, items: due, gap }) => {
        const today = dateKey(date) === dateKey(now);
        const short = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
        return (
          <section key={dateKey(date)} className={`tl-day${today ? " today" : ""}`} aria-label={date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}>
            {gap && (!planner || team) && (
              <p className="tl-gap">{planner ? `${gap} day${gap === 1 ? "" : "s"} with nothing planned` : `${gap} days`}</p>
            )}
            <header className="tl-date">
              {today ? "Today" : date.toLocaleDateString("en-GB", { weekday: "short" })}, {short}
            </header>
            <div className="tl-posts">{due.length ? (
                inOrder(due).map(post)
              ) : (
                <p className="tl-none">{taken.has(dateKey(now)) ? "No posts match the filters today" : planner ? "Nothing planned today" : "Nothing due today"}</p>
              )}</div>
          </section>
        );
      })}
      {undated.length > 0 && (
        <section className="tl-day undated" aria-label={planner ? "No Planned Date" : "No Due Date"}>
          <header className="tl-date">{planner ? "No Planned Date" : "No Due Date"}</header>
          <div className="tl-posts">{inOrder(undated).map(post)}</div>
        </section>
      )}
    </div>
  );
}

function TimelinePost({
  item: { c, dt },
  delivery,
  statuses,
  artwork,
  artworkKnown,
  thumbnail,
  previewed,
  late,
  onHover,
  onHoverEnd,
  onOpen,
}: {
  item: Item;
  delivery: "scheduled" | "continuous";
  statuses: StatusLike[] | undefined;
  artwork: PostArtwork | undefined;
  artworkKnown: boolean;
  thumbnail: ThumbnailAsset | undefined;
  previewed: boolean;
  late: boolean;
  onHover?: TimelineHover;
  onHoverEnd?: () => void;
  onOpen: () => void;
}) {
  const versions = artwork?.versions ?? [];
  const stacked = versions.length > 1;
  const shown = versions.slice(0, SHOWN_VERSIONS);
  const stack = useRef<HTMLDivElement>(null);
  const all = useRef<HTMLButtonElement>(null);
  const shut = useRef<HTMLButtonElement>(null);
  const [out, setOut] = useState(false);
  // The ones further back are drawn the first time it's pointed at, to be
  // there by the click.
  const [drawn, setDrawn] = useState(false);
  // With the tallest card's height, the latest's own size (the stack keeps
  // it while they're out), the room to the row's end, and what of it
  // Close Versions takes, if it's in words.
  const [fan, setFan] = useState<(Fan & { height: number; room: number; closing: number; front: { width: number; height: number } }) | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  // Which card the preview shows (outlined once they're out), and where the
  // pointer was: it takes a real move to change it, not a card sliding
  // under a pointer at rest.
  const [lit, setLit] = useState<number | null>(null);
  const on = useRef<number | null>(null);
  const at = useRef<{ x: number; y: number } | null>(null);
  const spot = useRef<{ x: number; y: number } | null>(null);
  // Till then they're sliding, and one passing under the pointer isn't the
  // one it's on.
  const settled = useRef(0);
  const open = stacked && out;

  const measure = useCallback(() => {
    const el = stack.current;
    const posts = el?.closest(".tl-posts");
    if (!el || !posts) return null;
    const all = [...el.querySelectorAll<HTMLElement>(".tl-card")];
    const words = shut.current?.querySelector("span")?.offsetWidth ?? 0;
    const closing = words && words + CLOSE_GAP;
    return {
      ...fanOut(all.map((card) => card.offsetWidth)),
      height: Math.max(...all.map((card) => card.offsetHeight)),
      room: posts.getBoundingClientRect().right - el.getBoundingClientRect().left - closing,
      closing,
      front: { width: all[0].offsetWidth, height: all[0].offsetHeight },
    };
  }, []);
  // Measured again as the older pictures load and take their own shapes.
  useLayoutEffect(() => {
    if (!open || !stack.current) return;
    const again = () => setFan(measure());
    const seen = new ResizeObserver(again);
    stack.current.querySelectorAll(".tl-card").forEach((card) => seen.observe(card));
    window.addEventListener("resize", again);
    return () => {
      seen.disconnect();
      window.removeEventListener("resize", again);
    };
  }, [open, drawn, measure]);
  const close = useCallback(() => {
    setOut(false);
    on.current = at.current = null;
    onHoverEnd?.();
  }, [onHoverEnd]);
  // A click anywhere else closes them, or Esc. Not one on their preview.
  useEffect(() => {
    if (!out) return;
    const away = (e: PointerEvent) => {
      const where = e.target as Element;
      if (!stack.current?.contains(where) && !where.closest(".evpop")) close();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [out, close]);

  const settling = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (settling.current && clearTimeout(settling.current)), []);
  const openOut = (e: React.MouseEvent) => {
    const f = measure();
    setDrawn(true);
    setFan(f);
    setOut(true);
    settled.current = e.timeStamp + SLIDE_MS;
    // Gone to one as they slid, and resting there: its preview once they're
    // still.
    const from = { x: e.clientX, y: e.clientY };
    if (settling.current) clearTimeout(settling.current);
    settling.current = setTimeout(() => {
      const here = spot.current;
      if (here && Math.hypot(here.x - from.x, here.y - from.y) >= MOVED) beneath.current();
    }, SLIDE_MS);
    // Its preview out of their way at once, if it's showing, and of the
    // latest still till the pointer moves; of the one there, the oldest,
    // when the latest's off the end.
    if (on.current === null) return;
    at.current = { x: e.clientX, y: e.clientY };
    const i = f && f.width > f.room ? shown.length - 1 : 0;
    on.current = i;
    setLit(i);
    preview(i, true);
  };
  // The preview beside the post, or once they're out beside all of them,
  // never over one: right beside the one pointed at was tried (2 Jan 2027),
  // and hid the ones to go to next. `i` counts from the latest.
  const preview = (i: number, out = open) => {
    const el = stack.current;
    if (!el || !onHover) return;
    const box = el.getBoundingClientRect();
    const f = out ? measure() : null;
    const rect = f
      ? new DOMRect(box.left - PAD, box.top + (box.height - f.height) / 2 - PAD, Math.min(f.width, f.room) + f.closing + PAD * 2, f.height + PAD * 2)
      : // With the two behind it, as far as they go when pointed at, and See
        // Versions past them, to be able to get to it.
        new DOMRect(box.left, box.top, Math.max(box.width + (stacked ? BEHIND : 0), (all.current?.getBoundingClientRect().right ?? 0) - box.left), box.height);
    onHover(c, i ? shown[i].versionNo : null, rect, out);
  };

  const point = (e: React.PointerEvent, i: number) => {
    if (e.pointerType !== "mouse") return;
    spot.current = { x: e.clientX, y: e.clientY };
    if (on.current === i || e.timeStamp < settled.current) return;
    if (at.current && Math.hypot(e.clientX - at.current.x, e.clientY - at.current.y) < MOVED) return;
    at.current = { x: e.clientX, y: e.clientY };
    on.current = i;
    setLit(i);
    preview(i);
  };
  // Whichever card is under the pointer, moved to it or not.
  const beneath = useRef(() => {});
  useEffect(() => {
    beneath.current = () => {
      const here = spot.current;
      if (!open || !here || !rail.current) return;
      const card = document.elementFromPoint(here.x, here.y)?.closest(".tl-card");
      const i = card ? [...rail.current.querySelectorAll(".tl-card")].indexOf(card) : -1;
      if (i < 0 && on.current !== null) {
        // Between two: not still the one that's gone.
        on.current = at.current = null;
        setLit(null);
        onHoverEnd?.();
      }
      if (i < 0 || i === on.current) return;
      at.current = here;
      on.current = i;
      setLit(i);
      preview(i);
    };
  });
  // Placed again once all of them are out.
  const replace = useRef(() => {});
  useEffect(() => {
    replace.current = () => on.current !== null && preview(on.current);
  });
  const width = fan?.width;
  useEffect(() => {
    if (out && width !== undefined) replace.current();
  }, [out, width]);

  // "Scroll for more", as the Board has it (direct instruction), anywhere on
  // them while there's more to the side.
  const tip = useScrollTip(() => out);
  // Once scrolled, the preview is of whichever's come under the pointer.
  const scrolling = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (scrolling.current && clearTimeout(scrolling.current)), []);
  const scrolled = () => {
    tip.area.onScroll();
    if (scrolling.current) clearTimeout(scrolling.current);
    scrolling.current = setTimeout(() => on.current !== null && beneath.current(), 120);
  };

  const art = (i: number) => (
    <PostThumb
      className="tl-art"
      fit
      artwork={shown[i] ? { ...artwork!, first: shown[i].first } : artwork}
      // The latest's; an earlier version is shown as it was.
      thumbnail={i === 0 ? thumbnail : undefined}
      emptyIcon={artworkKnown}
      format={c.format}
      sizes={c.sizes}
      removed={!!c.artwork_removed_at}
    />
  );
  const cards = stacked ? shown.slice(0, drawn ? SHOWN_VERSIONS : 3) : [null];

  return (
    <article className={`tl-post${stacked ? " many" : ""}${open ? " open" : ""}${c.archived_at ? " archived" : ""}`} data-post={c.id}>
      <div className="tl-stage">
        <div
          ref={stack}
          className="tl-stack"
          style={open && fan ? fan.front : undefined}
          onPointerEnter={() => stacked && setDrawn(true)}
          onPointerLeave={(e) => {
            if (e.pointerType !== "mouse") return;
            on.current = at.current = spot.current = null;
            onHoverEnd?.();
          }}
        >
          {/* Plain, and two however many versions there are, from two up: one
              has none behind it (direct instruction, 2 Jan 2027). */}
          {stacked && (
            <>
              <span className="tl-behind" aria-hidden="true" onClick={openOut} />
              <span className="tl-behind" aria-hidden="true" onClick={openOut} />
            </>
          )}
          <div
            ref={rail}
            className="tl-rail"
            {...tip.area}
            onScroll={scrolled}
            style={open && fan ? { width: Math.min(fan.width, fan.room) + PAD * 2, height: fan.height + PAD * 2, marginTop: -(fan.height / 2 + PAD) } : undefined}
          >
          {cards.map((v, i) => (
            <button
              key={v?.versionNo ?? "only"}
              type="button"
              className={`tl-card${open && previewed && lit === i ? " lit" : ""}`}
              data-depth={i}
              style={{ zIndex: cards.length - i, transform: open && fan ? `translateX(${fan.x[i] ?? 0}px)` : undefined, // The latest, with furthest to go, sets off first.
                transitionDelay: open ? `${i * 40}ms` : undefined }}
              aria-label={stacked && !open ? `${c.name}, show ${versions.length} versions` : v ? `${c.name}, V${v.versionNo}` : c.name}
              aria-expanded={stacked && !i ? open : undefined}
              // Behind, they're a picture until they're out.
              tabIndex={i && !open ? -1 : undefined}
              aria-hidden={i && !open ? true : undefined}
              onPointerEnter={(e) => point(e, i)}
              onPointerMove={(e) => point(e, i)}
              onClick={(e) => (stacked && !open ? openOut(e) : onOpen())}
            >
              {art(i)}
              {/* On the latest, which is the post's own. */}
              <span className="tl-tags">
                {v && <span className="tl-v">V{v.versionNo}</span>}
                {late && i === 0 && <span className="tl-v tl-late">Overdue</span>}
              </span>
              {/* On the last of the six: how many more are on its page. */}
              {i === SHOWN_VERSIONS - 1 && versions.length > SHOWN_VERSIONS && (
                <span className="tl-v tl-more" title={`${versions.length - SHOWN_VERSIONS} earlier on the post's page`}>
                  +{versions.length - SHOWN_VERSIONS}
                </span>
              )}
            </button>
          ))}
          {/* The room past the last, to scroll to. */}
          {open && fan && <span className="tl-end" aria-hidden="true" style={{ left: fan.width + PAD }} />}
          </div>
          {open && tip.label}
          {/* In words past the last of them (direct instruction, 2 Jan 2027);
              a phone, with no room there, keeps the cross on its edge. There
              while shut, unseen, for its width to be known. */}
          {stacked && (
            <button
              ref={shut}
              type="button"
              className="tl-close"
              style={open && fan ? { left: Math.min(fan.width, fan.room) + (fan.closing && CLOSE_GAP) } : undefined}
              aria-label="Close Versions"
              onClick={close}
            >
              <span>Close Versions</span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>
        {/* Says there are more, and opens them as the cards do (direct
            instruction, 2 Jan 2027). A phone has no room beside the work. */}
        {stacked && (
          <button ref={all} type="button" className="tl-all" aria-label={`See Versions of ${c.name}`} onPointerEnter={() => setDrawn(true)} onClick={openOut}>
            See Versions
          </button>
        )}
      </div>
      <button type="button" className="tl-name" onClick={onOpen}>
        {delivery === "scheduled" && dt && <span className="tl-time">{timeOf(dt)}</span>}
        {c.name}
      </button>
      {/* As the table's Format column has them (direct instruction). */}
      {postFormats(c).length > 0 && <FormatChips ids={postFormats(c)} />}
      <div className="tl-state">
        <span className="stg" style={{ background: isIdea(c) ? IDEA.color : stageColor(c.stage, c.exception) }}>
          {isIdea(c) ? `0. ${IDEA.label}` : postStatusText(c, statuses, delivery)}
        </span>
      </div>
    </article>
  );
}
