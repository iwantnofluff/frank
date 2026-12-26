"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { PostThumb } from "@/components/project/PostThumb";
import { useArtworkByCreative } from "@/hooks/use-artwork-by-creative";
import { useThumbnailsByCreative } from "@/hooks/use-thumbnails";
import { useCopyVersionsByCreative } from "@/hooks/use-copy-versions-by-creative";
import { baselineFor, engagementRate, FIGURES, figuresOf, interactions, type DatedPost } from "@/lib/post-results";
import type { Item } from "@/lib/client-report";
import { formatById } from "@/lib/formats";
import { MatchPost } from "./MatchPost";
import { WrittenPoints } from "./WrittenPoints";

// What We Delivered: a month's posts one by one (phase239, decided directly, after the
// agency's own report): each with its artwork, its words and how it did
// against the client's own average; and, once the month's report is
// generated, what Frank makes of it.
const SHOWN = 5;
const num = (n: number) => n.toLocaleString("en-GB");
const avg = (n: number) => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString("en-GB");
const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export interface KeptPosts {
  // As they were.
  captions: Record<string, string>;
  // Frank's, by post. A report from before they were monthly says nothing
  // where there's none.
  analyses: Record<string, string>;
  saveAnalysis: (postId: string, text: string) => Promise<unknown>;
  monthly: boolean;
}

export function PostByPost({
  items,
  all,
  formats,
  showProject,
  kept,
  printing,
  pictures,
  match,
  children,
}: {
  items: Item[];
  all: DatedPost[];
  // How many of each, when there's more than one.
  formats: string;
  showProject: boolean;
  kept?: KeptPosts;
  // Being downloaded: all of them, newest first.
  printing: boolean;
  // Instagram's own picture of a post, by its link.
  pictures: Map<string, string>;
  // The client whose Instagram a post can be found on by hand, and which of
  // its posts already are; none on a kept report, or with none connected.
  match?: { clientId: string; taken: Map<string, string> };
  // Work with no figures, under the posts.
  children?: ReactNode;
}) {
  const [order, setOrder] = useState<"new" | "best">("new");
  const [every, setEvery] = useState(false);
  const [matching, setMatching] = useState<Item | null>(null);
  const sorted = useMemo(() => {
    if (order === "new" || printing) return items;
    const score = (i: Item) => interactions(figuresOf(i.post)) ?? -1;
    return [...items].sort((a, b) => score(b) - score(a));
  }, [items, order, printing]);
  const shown = every || printing ? sorted : sorted.slice(0, SHOWN);
  // All of them from the start, so a download has nothing to wait for.
  const ids = items.map((i) => i.post.id);
  const { data: artwork } = useArtworkByCreative(ids);
  const { data: thumbnails } = useThumbnailsByCreative(ids);
  const { data: copy } = useCopyVersionsByCreative(kept ? [] : ids);
  const readAt = items.reduce<string | null>((m, i) => (i.post.readAt && (!m || i.post.readAt > m) ? i.post.readAt : m), null);

  return (
    <section className="rp-sec">
      <div className="rp-order">
        <div className="rp-sec-h">
          <h2>What We Delivered</h2>
          <span>
            Each post against the account’s own average.
            {readAt && ` Likes and comments read from Instagram on ${dayMonth(new Date(readAt))}.`}
          </span>
        </div>
        {items.length > 1 && (
          <label className="an-pick">
            <span>Order</span>
            <select aria-label="Order" value={order} onChange={(e) => setOrder(e.target.value as "new" | "best")}>
              <option value="new">Newest first</option>
              <option value="best">Most interactions first</option>
            </select>
          </label>
        )}
      </div>
      {formats && <p className="rp-formats">{formats}</p>}
      <div className="rp-posts">
        {shown.map((i) => {
          const f = figuresOf(i.post);
          const own: DatedPost = { id: i.post.id, at: i.at!, format: i.post.format, figures: f };
          const rate = engagementRate(f);
          const words = copy?.[i.post.id]?.[0]?.fields;
          const caption = kept ? (kept.captions[i.post.id] ?? "") : (words?.caption ?? words?.primary ?? "");
          return (
            <article className="rp-post" key={i.post.id} aria-label={i.post.name}>
              <PostThumb className="rp-art" artwork={artwork?.[i.post.id]} thumbnail={thumbnails?.[i.post.id]} format={i.post.format} emptyIcon instead={i.post.permalink ? pictures.get(i.post.permalink) : null} />
              <div className="rp-post-b">
                <div className="rp-post-h">
                  <h3>
                    <Link href={`/creatives/${i.post.id}`}>{i.post.name}</Link>
                  </h3>
                  <span>
                    {[dayMonth(i.at!), i.post.format ? (formatById(i.post.format)?.label ?? i.post.format) : null, showProject ? i.project.name : null]
                      .filter(Boolean)
                      .join(" · ")}
                    {i.post.permalink && (
                      <>
                        {"\u00a0· "}
                        <a href={i.post.permalink} target="_blank" rel="noreferrer">
                          See on Instagram
                        </a>
                        {match && (
                          <>
                            {"\u00a0· "}
                            <button type="button" className="rp-rematch" onClick={() => setMatching(i)}>
                              Change
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </span>
                </div>
                {caption && <p className="rp-cap">{caption}</p>}
                <dl className="rp-figs">
                  {FIGURES.filter((x) => f[x.key] !== undefined).map((x) => {
                    const base = baselineFor(own, all, x.key);
                    return (
                      <div key={x.key}>
                        <dt>{x.label}</dt>
                        <dd>
                          {num(f[x.key]!)}
                        </dd>
                        {base && (
                          <small title={`The average of their ${base.posts} ${base.sameFormat ? "posts in this format" : "posts"} in the 90 days before`}>
                            Average {avg(base.average)}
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
                {!Object.keys(f).length &&
                  (match && i.post.forInstagram && !i.post.found ? (
                    <div className="rp-nofigs">
                      <p className="rp-none">Frank couldn&rsquo;t find this post on Instagram, so it has no figures.</p>
                      <button type="button" className="btn sm" onClick={() => setMatching(i)}>
                        Find on Instagram
                      </button>
                    </div>
                  ) : (
                    <p className="rp-none rp-nofigs">
                      {i.post.forInstagram === false ? "Not an Instagram post, so it has no figures here." : `No figures from Instagram for this post${kept ? "" : " yet"}.`}
                    </p>
                  ))}
              </div>
              {kept && (kept.monthly || kept.analyses[i.post.id]) && (
                <div className="rp-post-a">
                  <WrittenPoints
                    label={`Analysis of ${i.post.name}`}
                    text={kept.analyses[i.post.id] ?? ""}
                    empty="Frank hasn't analysed this post."
                    save={(t) => kept.saveAnalysis(i.post.id, t)}
                    max={4000}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
      {items.length > SHOWN && (
        <button type="button" className="btn sm rp-more" onClick={() => setEvery((v) => !v)}>
          {every ? "Show Fewer" : `Show All ${items.length}`}
        </button>
      )}
      {children}
      {match && matching && <MatchPost item={matching} clientId={match.clientId} taken={match.taken} onClose={() => setMatching(null)} />}
    </section>
  );
}
