"use client";

import { useEffect } from "react";
import { useQueries, useQuery, type QueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { previewKey, thumbKey, largeKey } from "@/lib/artwork-preview";

// Storage buckets/upload aren't wired up yet (that's its own phase) — this
// just resolves whatever is in creative_versions.asset.storage_key today.
// A missing bucket fails the query rather than the render; callers show the
// "no artwork" state on error same as on empty data.
async function signedUrlFor(storageKey: string): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase.storage.from("assets").createSignedUrl(storageKey, 3600);
  if (error) throw error;
  return data.signedUrl;
}

const SIGNED_URL_FRESH_MS = 30 * 60_000;

// An artwork file's link for showing it: its lighter copy where one exists
// (lib/artwork-preview.ts), the original otherwise (videos, GIFs, anything
// uploaded before the copies). Small, for tables and feed grids: the small
// copy first, then the lighter one, then the original.
//
// Every link asked for in the same moment is signed in one request: a
// table or grid of 80 posts asks once, not 80 times. Each key's copies and
// original go together, and each caller gets its own answer.
type Size = "preview" | "thumb" | "full";
type Waiting = { key: string; size: Size; resolve: (url: string) => void; reject: (e: unknown) => void };
let waiting: Waiting[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
// Up to four paths per key; well inside what one createSignedUrls takes.
const BATCH_KEYS = 100;

// Last, the 400px copy: all that's left once the original was removed
// after the post went live (phase219).
const choices = (key: string, size: Size) =>
  size === "thumb" ? [thumbKey(key), previewKey(key), key] : size === "full" ? [largeKey(key), key, previewKey(key), thumbKey(key)] : [previewKey(key), key, thumbKey(key)];

async function signBatch(batch: Waiting[]) {
  const paths = [...new Set(batch.flatMap((w) => choices(w.key, w.size)))];
  try {
    const { data, error } = await createClient().storage.from("assets").createSignedUrls(paths, 3600);
    if (error) throw error;
    const url = (path: string) => data?.find((d) => d.path === path && !d.error && d.signedUrl)?.signedUrl;
    for (const w of batch) {
      const found = choices(w.key, w.size).map(url).find(Boolean);
      if (found) w.resolve(found);
      else w.reject(new Error("Object not found"));
    }
  } catch (e) {
    for (const w of batch) w.reject(e);
  }
}

function artworkUrlFor(storageKey: string, size: Size = "preview"): Promise<string> {
  return new Promise((resolve, reject) => {
    waiting.push({ key: storageKey, size, resolve, reject });
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
      const all = waiting;
      waiting = [];
      flushTimer = null;
      for (let i = 0; i < all.length; i += BATCH_KEYS) void signBatch(all.slice(i, i + BATCH_KEYS));
    }, 0);
  });
}

// The artwork's link for display (the lighter copy if there is one). Its
// own cache key, so the original's link (downloads) is never mixed up
// with it; the post page's server seeds this key.
// full: the large copy, else the original, for a frame larger than a phone (a web page's
// or an email's desktop window, an iPad), where the 1080px copy looked
// soft (reported directly, 20 Dec 2026).
export function useArtworkUrl(storageKey: string | undefined, full = false) {
  return useQuery({
    queryKey: full ? ["artwork-url-full", storageKey] : ["artwork-url", storageKey],
    queryFn: () => artworkUrlFor(storageKey!, full ? "full" : "preview"),
    enabled: !!storageKey,
    retry: false,
    staleTime: SIGNED_URL_FRESH_MS,
  });
}

// The small one, for a project table's cell and the feed grids: its own
// cache key, beside the display one.
export function useArtworkThumbUrl(storageKey: string | undefined) {
  return useQuery({
    queryKey: ["artwork-thumb-url", storageKey],
    queryFn: () => artworkUrlFor(storageKey!, "thumb"),
    enabled: !!storageKey,
    retry: false,
    staleTime: SIGNED_URL_FRESH_MS,
  });
}

// Ahead of the hover's own preview (direct instruction, 12 Dec 2026: it
// showed late): the display link signed and its image fetched the moment
// the pointer lands, into the same cache useArtworkUrl reads, so the
// preview opens on it.
export function prefetchArtwork(qc: QueryClient, storageKey: string | undefined) {
  if (!storageKey) return;
  void qc
    .fetchQuery({ queryKey: ["artwork-url", storageKey], queryFn: () => artworkUrlFor(storageKey), staleTime: SIGNED_URL_FRESH_MS })
    .then((url) => {
      new Image().src = url;
    })
    .catch(() => {});
}

// The same for a list's small copies, all signed together, into the cache
// useArtworkThumbUrl reads. Only copies are downloaded ahead: a file with
// none (a video, a GIF, an older upload) is an original of any size, so
// just its link is signed.
export function prefetchArtworkThumbs(qc: QueryClient, storageKeys: string[]) {
  for (const key of new Set(storageKeys)) {
    void qc
      .fetchQuery({ queryKey: ["artwork-thumb-url", key], queryFn: () => artworkUrlFor(key, "thumb"), staleTime: SIGNED_URL_FRESH_MS })
      .then((url) => {
        if (!decodeURIComponent(new URL(url).pathname).endsWith(key)) new Image().src = url;
      })
      .catch(() => {});
  }
}

export function useAssetSignedUrl(storageKey: string | undefined) {
  return useQuery({
    queryKey: ["asset-signed-url", storageKey],
    queryFn: () => signedUrlFor(storageKey!),
    enabled: !!storageKey,
    retry: false,
    // A link lasts an hour; kept for half of it, so the one the server
    // signed for the page is used rather than fetched again (and the image
    // downloaded twice).
    staleTime: SIGNED_URL_FRESH_MS,
  });
}

// Signs, and loads, every slide of a carousel up front — through the same
// cache useArtworkUrl reads — so moving to the next slide shows it
// straight away instead of a blank moment while its link is fetched.
// full: the copy an iPad or a desktop window shows (useArtworkUrl's own).
export function usePreloadAssets(storageKeys: (string | undefined)[], full = false) {
  const results = useQueries({
    queries: storageKeys.map((key) => ({
      queryKey: [full ? "artwork-url-full" : "artwork-url", key],
      queryFn: () => artworkUrlFor(key!, full ? "full" : "preview"),
      enabled: !!key,
      retry: false,
      staleTime: SIGNED_URL_FRESH_MS,
    })),
  });
  const urls = results.map((r) => r.data).filter((u): u is string => !!u);
  const joined = urls.join("\n");
  useEffect(() => {
    for (const u of joined.split("\n")) if (u) new Image().src = u;
  }, [joined]);
}
