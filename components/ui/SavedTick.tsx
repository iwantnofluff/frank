"use client";

import { useEffect, useRef, useState } from "react";

// "Saved" with a tick beside a field that saves as it's left (direct
// instruction, 7 Dec 2026: a rename saved with nothing to say so), for a
// couple of seconds. One at a time: the field just saved, by its key.
export function useSavedFlash(ms = 2200) {
  const [shown, setShown] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const flash = (key: string) => {
    if (timer.current) clearTimeout(timer.current);
    setShown(key);
    timer.current = setTimeout(() => setShown(null), ms);
  };
  return { shown, flash };
}

export function SavedTick({ show }: { show: boolean }) {
  return (
    <span className={`saved-tick${show ? " on" : ""}`} role="status" aria-live="polite">
      {show && (
        <>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          Saved
        </>
      )}
    </span>
  );
}
