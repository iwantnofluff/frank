"use client";

import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from "react";
import { useMyProfile } from "@/hooks/use-my-profile";
import { asDisplaySize, DISPLAY_SCALES, scaleAt, type DisplaySize } from "@/lib/display-size";

const Size = createContext<DisplaySize>("compact");

// How large Frank is for this person (phase260). On the page itself, so
// menus and windows drawn outside the app's own box follow too. The server
// says it first (app/(app)/layout.tsx), so a page never opens at the wrong
// size; gone again on leaving for sign-in or a review link.
export function DisplaySizeProvider({ initial, children }: { initial: DisplaySize; children: React.ReactNode }) {
  const { data: profile } = useMyProfile();
  const size = profile ? asDisplaySize(profile.display_size) : initial;
  useLayoutEffect(() => {
    const page = document.documentElement;
    if (size === "compact") delete page.dataset.size;
    else page.dataset.size = size;
    return () => {
      delete page.dataset.size;
    };
  }, [size]);
  return <Size.Provider value={size}>{children}</Size.Provider>;
}

function subscribe(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

// For what's measured or placed in code: the same scale as the stylesheet's.
export function useDisplayScale(): number {
  const size = useContext(Size);
  return useSyncExternalStore(
    subscribe,
    () => scaleAt(size, window.innerWidth),
    () => DISPLAY_SCALES[size],
  );
}

// Whether this window has room for any size above Compact.
export function useRoomForSizes(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => scaleAt("standard", window.innerWidth) > 1,
    () => true,
  );
}
