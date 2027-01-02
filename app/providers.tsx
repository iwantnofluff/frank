"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useButtonSwipe } from "@/components/ui/useButtonSwipe";
import { ScrollFades } from "@/components/ui/ScrollFades";

export function Providers({ children }: { children: React.ReactNode }) {
  // What's been read stays fresh for 30 seconds: coming back to a screen,
  // or to the tab, inside that shows it at once rather than asking again.
  // Saves refresh what they change straight away (each mutation's
  // invalidation), and open projects and posts update live (useLiveUpdates),
  // so this only spaces out re-reads nobody asked for.
  // It's kept for half an hour after its screen has gone (five minutes was
  // the default), so going back to a screen draws it whole at once, and
  // anything older than the 30 seconds is read again behind it. Signing out
  // clears it all.
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, gcTime: typeof window === "undefined" ? undefined : 30 * 60_000 } } }));
  useButtonSwipe();

  return (
    <QueryClientProvider client={queryClient}>
      <ScrollFades />
      {children}
    </QueryClientProvider>
  );
}
