"use client";

import { useEffect } from "react";

// What scrolls behind something that stays put fades out under it, not cut
// off (direct instruction, 2 Jan 2027), as the comments do (scroll-fade.ts).
// One listener for the whole app: each of these areas is marked
// data-fade-top while scrolled down, and a table's heading data-stuck while
// it's held at the top; globals.css draws the fade. Drawn over what scrolls,
// not a mask on it as the comments have: a mask would cut off any menu or
// window opened from inside.
const AREAS = [
  ".view",
  ".setmain",
  ".setnav",
  ".tblwrap",
  ".inplace",
  ".board-b",
  ".home-scroll",
  ".list-scroll",
  ".canvas",
  ".dk-main",
  ".dk-items",
  ".mprojpage",
  ".modal-b",
  ".coled",
  ".help-b",
  ".notif-b",
  ".cp-b",
  ".teampop-list",
  ".cchat-pastlist",
  ".colnunused",
  ".teamtbl",
  ".an-tablewrap",
].join();
const HEADS = ".pt-row.pt-head, .clients > .crow.head, .an-table thead th";

export function ScrollFades() {
  useEffect(() => {
    const onScroll = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !el.matches(AREAS)) return;
      const on = el.scrollTop > 1;
      if (on !== el.hasAttribute("data-fade-top")) {
        if (on) {
          // Under the Table's own headings; else the area's very top, past
          // its padding, which sticky counts from.
          const head = el.matches(".tblwrap") ? el.querySelector("thead") : null;
          el.style.setProperty("--fade-at", head ? `${head.getBoundingClientRect().height}px` : `-${getComputedStyle(el).paddingTop}`);
        }
        el.toggleAttribute("data-fade-top", on);
      }
      for (const head of el.querySelectorAll<HTMLElement>(HEADS)) {
        // Held down from where it starts, its table's top.
        const table = head.closest("table") ?? head.parentElement!;
        head.toggleAttribute("data-stuck", on && head.getBoundingClientRect().top - table.getBoundingClientRect().top > 2);
      }
    };
    // Scrolling doesn't bubble, but is heard on its way down.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);
  return null;
}
