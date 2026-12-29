"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { TabletOrientation } from "@/lib/post-templates";

// The phone's drawn size and the most it's scaled on screen: 10% up from
// the 0.85 it had (direct instruction). An iPhone 15 (direct instruction:
// true to the real phone): a 393 × 852 screen inside a 12px frame.
const HEIGHT = 876;
const MOST = 0.935;
const LEAST = 0.6;
// The space kept above it (margin-top), and below so it isn't flush.
const ABOVE = 20;
const BELOW = 16;
// Full size (direct instruction: a video small on a laptop): as tall as the
// window allows, less a margin, up to this.
const FILL_MOST = 1.6;
const FILL_MARGIN = 48;
// An iPad (decided directly: Other Content's formats), a fixed size as a
// real one is: an 11-inch iPad's 1180 × 820 screen inside an 18px frame, on
// its side or upright. It also fits the width it has, and can go smaller
// than a phone. The status bar takes the screen's top 22px.
const TABLET_SCREEN_W = 1180;
const TABLET_SCREEN_H = 820;
const TABLET_BEZEL = 18;
const TABLET_LEAST = 0.3;

const TABLET_STATUS = 22;
// A web page or an email (decided directly, 19 Dec 2026): a desktop
// window, a fixed 1440 × 900 as a laptop's browser is, inside a 1px edge,
// scaled to fit; the page runs its full length and scrolls within it.
const DESKTOP_SCREEN_W = 1440;
const DESKTOP_SCREEN_H = 900;
const DESKTOP_EDGE = 1;
const DESKTOP_LEAST = 0.25;
// Its height follows the space it has (direct instruction, 19 Dec 2026):
// as tall as fits, never shorter than this, with more room under it.
const DESKTOP_MIN_H = 500;
const DESKTOP_BELOW = 40;

// Full size, the room it has: Fullscreen's own area (narrowed while its
// comments are open beside it, direct instruction 19 Dec 2026), else the
// window.
function fillRoom(frame: HTMLElement | null): { w: number; h: number } {
  const area = frame?.closest(".pexpand");
  return area instanceof HTMLElement && area.clientWidth > 0
    ? { w: area.clientWidth, h: area.clientHeight }
    : { w: window.innerWidth, h: window.innerHeight };
}

// Fits now, and again whenever the window or that area changes size (the
// comments opened or closed).
function watchFill(frame: HTMLElement | null, fit: () => void) {
  fit();
  window.addEventListener("resize", fit);
  const area = frame?.closest(".pexpand");
  const observer = area instanceof HTMLElement ? new ResizeObserver(fit) : null;
  if (observer && area) observer.observe(area);
  return () => {
    window.removeEventListener("resize", fit);
    observer?.disconnect();
  };
}

// A phone around the Feed Preview and the Content post (direct
// instruction): the outline, notch and side buttons drawn in CSS so they
// stay crisp; the screen's contents fill it and scroll within it. It
// scales down to fit the canvas's height, so its bottom is never cut off
// on a shorter window. zoom keeps layout and hit-testing in step, unlike a
// transform.
export function PhoneFrame({
  children,
  reserve = 0,
  scale = 1,
  fill = false,
  device = "phone",
  reserveX = 0,
  orientation,
}: {
  children: ReactNode;
  // Height kept free beside it in the space it fits (a title above, a note
  // below), on the review link (direct instruction: the Reel fits the screen).
  reserve?: number;
  // A share of its usual size (direct instruction: 0.85 on a post's page,
  // to make room for the previous and next post beside it).
  scale?: number;
  // Shown full size over the page: fitted to the window instead.
  fill?: boolean;
  // A phone, an iPad, or a desktop window.
  device?: "phone" | "tablet" | "desktop";
  // An iPad's: width kept free beside it (the arrows to the posts either
  // side).
  reserveX?: number;
  // Which way an iPad is held (lib/post-templates.ts tabletOrientation),
  // given the shape of the artwork on it once that's loaded.
  orientation?: (artRatio: number | null) => TabletOrientation;
}) {
  const desktop = device === "desktop";
  // Laid out as an iPad, the desktop window too: wide, fitted to the width.
  const tablet = device === "tablet" || desktop;
  const ref = useRef<HTMLDivElement>(null);
  // The artwork's own shape, read from its image: which way the iPad turns
  // for it, and how large it can be drawn whole (--art-r).
  const [artRatio, setArtRatio] = useState<number | null>(null);
  // Turned to suit artwork that hasn't loaded yet: which way isn't known.
  const turns = tablet && !desktop && !!orientation && orientation(0.5) !== orientation(2);
  const [loading, setLoading] = useState(true);
  // The desktop window's screen height, as drawn: the room it has, at its zoom.
  const [desktopH, setDesktopH] = useState(DESKTOP_SCREEN_H);
  useLayoutEffect(() => {
    const frame = ref.current;
    if (!tablet || !frame) return;
    const read = () => {
      const img = frame.querySelector<HTMLImageElement>(".ig-media img");
      const next = img && img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : null;
      // On its way: its link being signed, or the file itself. Until it's
      // here the iPad stays as it was, not back on its side for a moment
      // between two upright slides (reported directly, 29 Dec 2026).
      const coming = next === null && (img ? !img.complete : !!frame.querySelector(".ig-media .ig-hold"));
      setLoading(coming);
      if (!coming) setArtRatio(next);
    };
    read();
    // load and error don't bubble, but are seen on their way down.
    frame.addEventListener("load", read, true);
    frame.addEventListener("error", read, true);
    return () => {
      frame.removeEventListener("load", read, true);
      frame.removeEventListener("error", read, true);
    };
  });
  const portrait = !desktop && tablet && orientation?.(artRatio) === "portrait";
  const screen = desktop
    ? { w: DESKTOP_SCREEN_W, h: desktopH }
    : portrait
      ? { w: TABLET_SCREEN_H, h: TABLET_SCREEN_W }
      : { w: TABLET_SCREEN_W, h: TABLET_SCREEN_H };
  const edge = desktop ? DESKTOP_EDGE : TABLET_BEZEL;
  const frameW = screen.w + edge * 2;
  const frameH = screen.h + edge * 2;
  const height = tablet ? frameH : HEIGHT;
  const least = desktop ? DESKTOP_LEAST : tablet ? TABLET_LEAST : LEAST;
  const [zoom, setZoom] = useState(MOST * scale);

  useLayoutEffect(() => {
    // The desktop window: its width fits, its height takes the rest.
    if (desktop) {
      const settle = (z: number, roomH: number) => {
        setZoom(z);
        setDesktopH(Math.max(DESKTOP_MIN_H, Math.round(roomH / z - DESKTOP_EDGE * 2)));
      };
      if (fill) {
        const fitWindow = () => {
          const room = fillRoom(ref.current);
          const z = Math.max(least, Math.min(FILL_MOST, (room.w - FILL_MARGIN * 2) / frameW));
          settle(z, room.h - FILL_MARGIN * 2);
        };
        return watchFill(ref.current, fitWindow);
      }
      const canvas = ref.current?.closest(".canvas, .dk-main");
      if (!(canvas instanceof HTMLElement)) return;
      const fitCanvas = () => {
        const style = getComputedStyle(canvas);
        const roomH =
          canvas.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - ABOVE - DESKTOP_BELOW - reserve;
        const across = canvas.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - reserveX;
        settle(Math.max(least * scale, Math.min(MOST * scale, across / frameW)), roomH);
      };
      fitCanvas();
      const observer = new ResizeObserver(fitCanvas);
      observer.observe(canvas);
      return () => observer.disconnect();
    }
    if (fill) {
      const fitWindow = () => {
        const room = fillRoom(ref.current);
        setZoom(
          Math.max(
            least,
            Math.min(
              FILL_MOST,
              (room.h - FILL_MARGIN * 2) / height,
              tablet ? (room.w - FILL_MARGIN * 2) / frameW : Infinity,
            ),
          ),
        );
      };
      return watchFill(ref.current, fitWindow);
    }
    // The Review page's canvas, or the review link's desktop middle.
    const canvas = ref.current?.closest(".canvas, .dk-main");
    if (!(canvas instanceof HTMLElement)) return;
    function fit() {
      const style = getComputedStyle(canvas as HTMLElement);
      const room =
        (canvas as HTMLElement).clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom) -
        ABOVE -
        BELOW -
        reserve;
      const across = (canvas as HTMLElement).clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - reserveX;
      setZoom(Math.max(least * scale, Math.min(MOST * scale, room / height, tablet ? across / frameW : Infinity)));
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [reserve, reserveX, scale, height, frameW, least, tablet, desktop, fill]);

  return (
    // --pf-zoom lets text inside be sized as seen, not as drawn.
    <div
      className={`phoneframe${tablet ? " tablet" : ""}${desktop ? " desktop" : ""}${portrait ? " portrait" : ""}`}
      ref={ref}
      style={{ zoom, "--pf-zoom": zoom, ...(tablet
          ? {
              width: frameW,
              height: frameH,
              // The room under the status bar, and the artwork's shape.
              "--screen-w": `${screen.w}px`,
              "--screen-h": `${screen.h - (desktop ? 0 : TABLET_STATUS)}px`,
              // A board's, which has no status bar: the whole of it.
              "--screen-full": `${screen.h}px`,
              "--art-r": artRatio ?? 1,
              // The first artwork's shape not known yet: its room held,
              // rather than an iPad that then turns.
              visibility: turns && loading && artRatio === null ? "hidden" : undefined,
            }
          : {}) } as CSSProperties}
    >
      <span className="pf-notch" aria-hidden="true" />
      {/* An iPhone 15's: the side button on the right; the Action button
          and the two volume buttons on the left. */}
      <span className="pf-btn pf-btn-side" aria-hidden="true" />
      <span className="pf-btn pf-btn-action" aria-hidden="true" />
      <span className="pf-btn pf-btn-volup" aria-hidden="true" />
      <span className="pf-btn pf-btn-voldown" aria-hidden="true" />
      <div className="pf-screen">{children}</div>
    </div>
  );
}
