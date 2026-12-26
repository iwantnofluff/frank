"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useWarmRoute } from "@/hooks/use-warm-route";
import { warmPage } from "@/lib/warm-page";

// How long the pointer rests on a link first, so sweeping across a list
// doesn't load everything in it.
const SETTLE_MS = 65;

// A page got ready as the pointer rests on its link, a finger lands on it
// or the keyboard reaches it: the page itself and what it opens with
// (lib/warm-page.ts). Listened for once here rather than on every link; a
// button that opens a page says which with data-warm.
export function WarmLinks() {
  const queryClient = useQueryClient();
  const warmRoute = useWarmRoute();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let resting: Element | null = null;
    const linkOf = (e: Event) => (e.target instanceof Element ? e.target.closest("a[href], [data-warm]") : null);
    const warm = (el: Element) => {
      const href = el.getAttribute("data-warm") ?? el.getAttribute("href") ?? "";
      if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/api/") || el.getAttribute("target")) return;
      const path = href.split(/[?#]/)[0];
      if (path === window.location.pathname) return;
      warmRoute(href);
      warmPage(queryClient, path);
    };
    const over = (e: Event) => {
      const el = linkOf(e);
      if (el === resting) return;
      clearTimeout(timer);
      resting = el;
      if (el) timer = setTimeout(() => warm(el), SETTLE_MS);
    };
    const now = (e: Event) => {
      const el = linkOf(e);
      if (el) warm(el);
    };
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerdown", now, { passive: true });
    document.addEventListener("focusin", now);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", now);
      document.removeEventListener("focusin", now);
    };
  }, [queryClient, warmRoute]);
  return null;
}
