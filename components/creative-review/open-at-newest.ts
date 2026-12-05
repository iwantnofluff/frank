import { useLayoutEffect, useRef } from "react";

// A post's comments open at the newest, the oldest above (direct
// instruction, 5 Dec 2026): once per post, when its comments have loaded,
// the list is scrolled to its foot, as a conversation is, the newest by the
// box. A list that doesn't scroll on its own (a phone's, in the page)
// is left alone; a comment picked out (a pin, a notification) still scrolls
// to itself afterwards. Returns the ref for the list.
export function useOpenAtNewest(postId: string | undefined, loaded: boolean) {
  const list = useRef<HTMLDivElement>(null);
  const done = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!list.current || !postId || !loaded || done.current === postId) return;
    done.current = postId;
    list.current.scrollTop = list.current.scrollHeight;
  }, [postId, loaded]);
  return list;
}
