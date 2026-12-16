"use client";

import { useEffect, type RefObject } from "react";

// A scrolling list's edges fade where there's more to scroll to (direct
// instruction, 16 Dec 2026: the comments), not cut off at the edge: marks
// the box data-fade-top while scrolled down from its top, data-fade-bottom
// while there's more below, for its CSS mask. Checked as it scrolls, as
// the box changes size, and as what's in it changes.
export function useScrollFade(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const top = el.scrollTop > 1;
      const bottom = el.scrollHeight - el.clientHeight - el.scrollTop > 1;
      el.toggleAttribute("data-fade-top", top);
      el.toggleAttribute("data-fade-bottom", bottom);
    };
    check();
    el.addEventListener("scroll", check, { passive: true });
    const resized = new ResizeObserver(check);
    resized.observe(el);
    const changed = new MutationObserver(check);
    changed.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      el.removeEventListener("scroll", check);
      resized.disconnect();
      changed.disconnect();
    };
  }, [ref]);
}
