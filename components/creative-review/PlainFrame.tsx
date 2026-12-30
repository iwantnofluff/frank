"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { postSize, type FormatSizes } from "@/lib/formats";
import { plainFit } from "@/lib/plain-fit";
import { postTemplate } from "@/lib/post-templates";
import { FILL_MARGIN, fillRoom, PhoneFrame, watchFill } from "./PhoneFrame";

// The space above it and below, as the phone's.
const ABOVE = 20;
const BELOW = 16;
// Kept under it where it has copy, so there's a sight of it to scroll to.
const COPY_PEEK = 76;
// The least the whole is wide, for its copy to read.
const LEAST_W = 320;
// The empty place of a piece with no artwork yet.
const EMPTY_W = 520;

// Work that isn't a phone's or a web page's (direct instruction, 30 Dec
// 2026): no template, just the work in a thin grey border, whole and as
// large as fits, its copy under it. A long one scrolls within its border.
function PlainFrame({
  children,
  ratio,
  email,
  reserve,
  reserveX,
  fill,
}: {
  children: ReactNode;
  // Its chosen size's shape, until the artwork's own is known.
  ratio: number | null;
  email: boolean;
  reserve: number;
  reserveX: number;
  fill: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // What's on it: its shape, a video's bar under it, whether it's still on
  // its way, and whether there's copy.
  const [art, setArt] = useState<{ ratio: number | null; bar: number; empty: boolean; loading: boolean; copy: boolean }>({
    ratio: null,
    bar: 0,
    empty: false,
    loading: true,
    copy: false,
  });
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const read = () => {
      const img = frame.querySelector<HTMLImageElement>(".ig-media .ig-frame img, .ig-media > img");
      const video = frame.querySelector<HTMLVideoElement>(".ig-media video");
      const w = video?.videoWidth || img?.naturalWidth || 0;
      const h = video?.videoHeight || img?.naturalHeight || 0;
      const empty = !!frame.querySelector(".ig-media .ig-noart");
      const next = w && h ? w / h : null;
      const loading = next === null && (img ? !img.complete : !video && !!frame.querySelector(".ig-media .ig-hold"));
      const bar = frame.querySelector<HTMLElement>(".ig-media .vbar")?.offsetHeight ?? 0;
      const copy = !!frame.querySelector(".plain-copy");
      setArt((was) => {
        // Until the next slide is here, as it was.
        const now = { ratio: loading ? was.ratio : next, bar, empty, loading, copy };
        return (Object.keys(now) as (keyof typeof now)[]).every((k) => now[k] === was[k]) ? was : now;
      });
    };
    read();
    // They don't bubble, but are seen on their way down.
    const events = ["load", "error", "loadedmetadata"];
    for (const e of events) frame.addEventListener(e, read, true);
    return () => {
      for (const e of events) frame.removeEventListener(e, read, true);
    };
  });

  useLayoutEffect(() => {
    if (fill) {
      return watchFill(ref.current, () => {
        const area = fillRoom(ref.current);
        setRoom({ w: area.w - FILL_MARGIN * 2, h: area.h - FILL_MARGIN * 2 });
      });
    }
    // The Review page's canvas, or the review link's desktop middle.
    const canvas = ref.current?.closest(".canvas, .dk-main");
    if (!(canvas instanceof HTMLElement)) return;
    const fit = () => {
      const style = getComputedStyle(canvas);
      setRoom({
        w: canvas.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - reserveX,
        h: canvas.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - ABOVE - BELOW - reserve,
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [fill, reserve, reserveX]);

  // Less its border, a pixel each side.
  const w = Math.max(200, (room?.w ?? EMPTY_W) - 2);
  const h = Math.max(260, (room?.h ?? EMPTY_W) - (art.copy ? COPY_PEEK : 0) - 2);
  const shape = art.ratio ?? ratio;
  const fit = art.empty
    ? { w: Math.round(Math.min(w, EMPTY_W, h * (ratio ?? 1))), long: false }
    : plainFit({ ratio: shape ?? 1, w, h: h - art.bar, email, longW: email ? (fill ? 900 : 600) : fill ? 1100 : 800 });

  return (
    <div
      ref={ref}
      className={`phoneframe plain${fit.long ? " long" : ""}${art.loading && shape !== null ? " waiting" : ""}`}
      style={
        {
          width: Math.min(Math.max(fit.w + 2, LEAST_W), w + 2),
          "--plain-w": `${fit.w + 2}px`,
          "--plain-h": `${h}px`,
          // The shape kept while the next slide loads.
          "--plain-r": shape ?? 1,
          "--plain-room": `${room?.h ?? 0}px`,
          // Its shape not known yet: its room held, rather than one that jumps.
          visibility: !room || (art.loading && shape === null) ? "hidden" : undefined,
        } as CSSProperties
      }
    >
      <div className="pf-screen">{children}</div>
    </div>
  );
}

// A post in what it's shown in: a phone, a web page's window, or nothing.
export function PostFrame({
  format,
  sizes,
  children,
  reserve = 0,
  reserveX = 0,
  scale,
  fill = false,
}: {
  format: string | null | undefined;
  sizes?: FormatSizes | null;
  children: ReactNode;
  reserve?: number;
  reserveX?: number;
  scale?: number;
  fill?: boolean;
}) {
  const t = postTemplate(format);
  if (t.device !== "plain") {
    return (
      <PhoneFrame device={t.device} reserve={reserve} reserveX={reserveX} scale={scale} fill={fill}>
        {children}
      </PhoneFrame>
    );
  }
  const size = postSize(format, sizes);
  return (
    <PlainFrame ratio={size ? size.w / size.h : null} email={t.platform === "email"} reserve={reserve} reserveX={reserveX} fill={fill}>
      {children}
    </PlainFrame>
  );
}
