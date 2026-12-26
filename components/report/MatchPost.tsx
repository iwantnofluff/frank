"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useClientInstagramFeed, useMatchInstagramPost } from "@/hooks/use-instagram";
import type { Item } from "@/lib/client-report";
import { errorMessage } from "@/lib/errors";

const day = (at: string | Date) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const kindOf = (p: { reel: boolean; carousel: boolean; kind: string }) => (p.reel ? "Reel" : p.carousel ? "Carousel" : p.kind === "VIDEO" ? "Video" : "Post");

// The account's own posts to pick from, for one Frank couldn't find by its
// caption: those nearest its date first. Nothing is typed in.
export function MatchPost({ item, clientId, taken, onClose }: { item: Item; clientId: string; taken: Map<string, string>; onClose: () => void }) {
  const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } = useClientInstagramFeed(clientId);
  const match = useMatchInstagramPost(clientId);
  const [picked, setPicked] = useState<string | null>(null);
  const near = item.at!.getTime();
  const posts = (data?.pages ?? [])
    .flatMap((p) => (p.status === "ok" ? p.feed.posts : []))
    .sort((a, b) => Math.abs(Date.parse(a.at) - near) - Math.abs(Date.parse(b.at) - near));
  const unread = error ? errorMessage(error, "Couldn't load their Instagram") : data?.pages[0].status !== "ok" && data ? "Frank couldn't read their Instagram. It may need connecting again." : null;
  const save = (mediaId: string | null) => match.mutate({ creativeId: item.post.id, mediaId }, { onSuccess: onClose });
  return (
    <Modal
      hideCloseButton
      title="Find on Instagram"
      onClose={onClose}
      footer={
        <>
          {item.post.permalink && (
            <button type="button" className="btn" disabled={match.isPending} onClick={() => save(null)}>
              Unmatch
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn primary" disabled={!picked || match.isPending} onClick={() => save(picked)}>
            {match.isPending ? "Saving…" : "Match Post"}
          </button>
        </>
      }
    >
      <p className="sub">
        Which of their posts is {item.post.name}? The nearest to {day(item.at!)} come first.
      </p>
      {match.error && <p className="autherr">{errorMessage(match.error, "That couldn't be saved")}</p>}
      {unread && <p className="autherr">{unread}</p>}
      {isPending && <p className="sub">Frank is working…</p>}
      {data && !unread && !posts.length && <p className="sub">There are no posts on their Instagram yet.</p>}
      <ul className="igpick">
        {posts.map((p) => {
          const its = p.permalink === item.post.permalink;
          const other = its ? undefined : taken.get(p.permalink);
          return (
            <li key={p.id}>
              <button type="button" aria-pressed={picked === p.id} disabled={its || !!other} onClick={() => setPicked(p.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Instagram's own short-lived link */}
                {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <i />}
                <span>
                  <small>
                    {day(p.at)} · {kindOf(p)}
                    {its && " · Matched now"}
                    {other && ` · Matched to ${other}`}
                  </small>
                  <span className="igpick-c">{p.caption?.trim() || "No caption"}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {hasNextPage && (
        <button type="button" className="btn sm rp-more" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? "Loading…" : "Show More"}
        </button>
      )}
    </Modal>
  );
}
