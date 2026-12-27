"use client";

import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CreativePreviewPopover } from "@/components/project/CreativePreviewPopover";
import { useArtworkByCreative } from "@/hooks/use-artwork-by-creative";
import { prefetchArtwork, prefetchArtworkThumbs } from "@/hooks/use-asset-signed-url";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { useCopyVersionsByCreative } from "@/hooks/use-copy-versions-by-creative";
import { useInstagramConnections } from "@/hooks/use-instagram";
import type { NotificationRow } from "@/hooks/use-notifications";
import { useThumbnailsByCreative } from "@/hooks/use-thumbnails";

export type NotifiedPost = Pick<
  NonNullable<NotificationRow["creative"]>,
  "id" | "name" | "format" | "formats" | "sizes" | "artwork_removed_at" | "published_at" | "project"
>;

// Enough for the first few screens of the list; one further down asks for
// itself as it's hovered.
const READY = 30;

// A list's previews on hover, the Notifications panel's and the Report's,
// got ready while the list is open (reported
// directly, 25 Dec 2026: they showed late): every listed post's artwork,
// thumbnail and copy in one request each, as the project's table does, and
// their small pictures loaded, so a hover opens on them. The sharp picture
// is fetched as the pointer lands and takes the small one's place.
export function NotificationPreview({
  posts,
  pointed,
  hover,
  onMouseEnter,
  onMouseLeave,
}: {
  posts: NotifiedPost[];
  // The post under the pointer, before its preview opens.
  pointed: string | null;
  hover: { post: NotifiedPost; rect: DOMRect; through?: boolean } | null;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const queryClient = useQueryClient();
  const ready = useMemo(() => [...new Map(posts.map((p) => [p.id, p])).values()].slice(0, READY), [posts]);
  const ids = ready.map((p) => p.id);
  const { data: artwork } = useArtworkByCreative(ids);
  const { data: thumbnails } = useThumbnailsByCreative(ids);
  const { data: copy } = useCopyVersionsByCreative(ids);
  const { data: logos } = useAvatarUrls(ready.map((p) => p.project?.client?.logo_asset_id));
  // The preview reads a connected client's handle from this.
  useInstagramConnections();

  const keyOf = (id: string) => (thumbnails?.[id] ?? artwork?.[id]?.first)?.storage_key;
  const keys = artwork && thumbnails ? ids.map(keyOf).filter((k): k is string => !!k).join("\n") : "";
  useEffect(() => {
    if (keys) prefetchArtworkThumbs(queryClient, keys.split("\n"));
  }, [queryClient, keys]);
  const pointedKey = pointed ? keyOf(pointed) : undefined;
  useEffect(() => prefetchArtwork(queryClient, pointedKey), [queryClient, pointedKey]);

  if (!hover) return null;
  const { post } = hover;
  const client = post.project?.client;
  // On the body: fixed to the window, not to the panel, whose own motion
  // would otherwise hold it.
  return createPortal(
    <CreativePreviewPopover
      key={post.id}
      creative={post}
      projectId={post.project?.id}
      client={client ? { id: client.id, name: client.name, logoUrl: client.logo_asset_id ? (logos?.[client.logo_asset_id] ?? null) : null } : undefined}
      anchorRect={hover.rect}
      through={hover.through}
      hint={
        artwork && thumbnails && ids.includes(post.id)
          ? { artwork: artwork[post.id], thumbnail: thumbnails[post.id], copyFields: copy?.[post.id]?.[0]?.fields }
          : undefined
      }
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    />,
    document.body,
  );
}
