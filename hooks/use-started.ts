"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

// False on the server and in the browser's first pass over what it drew,
// then true. A page that opens with data waits for it: the app's bars start
// before the page does and may have what the server drew it without
// (SeedOnStart), and the two have to match or the page is drawn again.
export function useStarted() {
  return useSyncExternalStore(never, () => true, () => false);
}
