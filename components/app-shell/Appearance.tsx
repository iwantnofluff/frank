"use client";

import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from "react";
import { useMyProfile } from "@/hooks/use-my-profile";
import { asAppearance, DARK_QUERY, type Appearance } from "@/lib/appearance";

const Dark = createContext(false);

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

// Light or dark for this person (phase261), on the page itself, as their
// size is (DisplaySize.tsx). Gone on leaving for sign-in or a review link,
// which are always light.
export function AppearanceProvider({ initial, children }: { initial: Appearance; children: React.ReactNode }) {
  const { data: profile } = useMyProfile();
  const appearance = profile ? asAppearance(profile.appearance) : initial;
  const deviceDark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DARK_QUERY).matches,
    () => false,
  );
  const dark = appearance === "dark" || (appearance === "system" && deviceDark);
  useLayoutEffect(() => {
    const page = document.documentElement;
    if (dark) page.dataset.theme = "dark";
    else delete page.dataset.theme;
    return () => {
      delete page.dataset.theme;
    };
  }, [dark]);
  return <Dark.Provider value={dark}>{children}</Dark.Provider>;
}

export function useDark(): boolean {
  return useContext(Dark);
}
