"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PostThumb } from "@/components/project/PostThumb";
import { useArtworkByCreative } from "@/hooks/use-artwork-by-creative";
import { useThumbnailsByCreative } from "@/hooks/use-thumbnails";
import { useCopyVersionsByCreative } from "@/hooks/use-copy-versions-by-creative";
import { useSavePostResults } from "@/hooks/use-client-report";
import { baselineFor, engagementRate, FIGURES, figuresOf, interactions, type DatedPost } from "@/lib/post-results";
import type { Item } from "@/lib/client-report";
import { formatById } from "@/lib/formats";
import { DraftedPoints, Points } from "./DraftedPoints";
import { FiguresModal } from "./FiguresModal";

// The period's posts one by one (phase239, decided directly, after the
// agency's own report): each with its artwork, its words, how it did
// against the client's own average, and what to make of it.
const SHOWN = 5;
const num = (n: number) => n.toLocaleString("en-GB");
const avg = (n: number) => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString("en-GB");
const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// In a kept Report (phase241) nothing here can be changed: its figures and
// captions are as they were.
export function PostByPost({
  items,
  all,
  clientId,
  showProject,
  kept,
}: {
  items: Item[];
  all: DatedPost[];
  clientId: string;
  showProject: boolean;
  kept?: { captions: Record<string, string> };
}) {
  const [order, setOrder] = useState<"new" | "best">("new");
  const [every, setEvery] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  const save = useSavePostResults(clientId);
  const sorted = useMemo(() => {
    if (order === "new") return items;
    const score = (i: Item) => interactions(figuresOf(i.post)) ?? -1;
    return [...items].sort((a, b) => score(b) - score(a));
  }, [items, order]);
  const shown = every ? sorted : sorted.slice(0, SHOWN);
  const ids = shown.map((i) => i.post.id);
  const { data: artwork } = useArtworkByCreative(ids);
  const { data: thumbnails } = useThumbnailsByCreative(ids);
  const { data: copy } = useCopyVersionsByCreative(kept ? [] : ids);
  const typingPost = items.find((i) => i.post.id === typing)?.post;
  const readAt = items.reduce<string | null>((m, i) => (i.post.readAt && (!m || i.post.readAt > m) ? i.post.readAt : m), null);

  return (
    <>
      <div className="rp-order">
        <label className="an-pick">
          <span>Order</span>
          <select aria-label="Order" value={order} onChange={(e) => setOrder(e.target.value as "new" | "best")}>
            <option value="new">Newest first</option>
            <option value="best">Most interactions first</option>
          </select>
        </label>
        {readAt && <span className="an-note">Likes and comments read from Instagram on {dayMonth(new Date(readAt))}.</span>}
      </div>
      <div className="rp-posts">
        {shown.map((i) => {
          const f = figuresOf(i.post);
          const own: DatedPost = { id: i.post.id, at: i.at!, format: i.post.format, figures: f };
          const rate = engagementRate(f);
          const words = copy?.[i.post.id]?.[0]?.fields;
          const caption = kept ? (kept.captions[i.post.id] ?? "") : (words?.caption ?? words?.primary ?? "");
          return (
            <article className="rp-post" key={i.post.id} aria-label={i.post.name}>
              <PostThumb className="rp-art" artwork={artwork?.[i.post.id]} thumbnail={thumbnails?.[i.post.id]} format={i.post.format} emptyIcon />
              <div className="rp-post-b">
                <div className="rp-post-h">
                  <h3>
                    <Link href={`/creatives/${i.post.id}`}>{i.post.name}</Link>
                  </h3>
                  <span>
                    {[dayMonth(i.at!), i.post.format ? (formatById(i.post.format)?.label ?? i.post.format) : null, showProject ? i.project.name : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                {caption && <p className="rp-cap">{caption}</p>}
                <dl className="rp-figs">
                  {FIGURES.filter((x) => f[x.key] !== undefined).map((x) => {
                    const unit = "percent" in x ? "%" : "";
                    const base = baselineFor(own, all, x.key);
                    return (
                      <div key={x.key}>
                        <dt>{x.label}</dt>
                        <dd>
                          {num(f[x.key]!)}
                          {unit}
                        </dd>
                        {base && (
                          <small title={`The average of their ${base.posts} ${base.sameFormat ? "posts in this format" : "posts"} in the 90 days before`}>
                            Average {avg(base.average)}
                            {unit}
                          </small>
                        )}
                      </div>
                    );
                  })}
                  {rate !== null && (
                    <div>
                      <dt>Engagement rate</dt>
                      <dd>{(rate * 100).toFixed(1)}%</dd>
                      <small title="Likes, comments, saves and shares, of the accounts reached">Of accounts reached</small>
                    </div>
                  )}
                </dl>
                {kept ? (
                  i.post.analysis && (
                    <div className="rp-points">
                      <Points text={i.post.analysis} />
                    </div>
                  )
                ) : (
                  <>
                    <button type="button" className="btn sm rp-figbtn" aria-label={`Edit figures: ${i.post.name}`} onClick={() => setTyping(i.post.id)}>
                      {Object.keys(f).length ? "Edit Figures" : "Add Figures"}
                    </button>
                    <DraftedPoints
                      label={`Analysis of ${i.post.name}`}
                      text={i.post.analysis}
                      postId={i.post.id}
                      save={(analysis) => save.mutateAsync({ postId: i.post.id, analysis })}
                      max={4000}
                    />
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {items.length > SHOWN && (
        <button type="button" className="btn sm rp-more" onClick={() => setEvery((v) => !v)}>
          {every ? "Show Fewer" : `Show All ${items.length}`}
        </button>
      )}
      {typingPost && <FiguresModal key={typingPost.id} post={typingPost} clientId={clientId} onClose={() => setTyping(null)} />}
    </>
  );
}
