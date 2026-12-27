"use client";

import { useEffect, useRef, useState } from "react";

// A moment's rest on a post opens its preview, so passing over a list on
// the way elsewhere doesn't; it stays while the pointer crosses onto it.
const OPEN_MS = 80;
const CLOSE_MS = 200;

// What a preview opens beside; `through` when it has to cover other rows, so
// the pointer goes through it to them.
export type Beside = Pick<HTMLElement, "getBoundingClientRect"> & { through?: boolean };

// A list's hover preview (NotificationPreview draws it): which post is
// under the pointer, and which one's preview is open and beside what.
export function usePostHover<P extends { id: string }>() {
  const [hover, setHover] = useState<{ post: P; rect: DOMRect; through?: boolean } | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hold = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  useEffect(() => () => hold(), []);
  return {
    hover,
    pointed,
    hold,
    enter: (post: P, target: Beside) => {
      hold();
      setPointed(post.id);
      const rect = target.getBoundingClientRect();
      timer.current = setTimeout(() => setHover({ post, rect, through: target.through }), OPEN_MS);
    },
    leave: () => {
      hold();
      timer.current = setTimeout(() => setHover(null), CLOSE_MS);
    },
    close: () => {
      hold();
      setHover(null);
    },
  };
}
