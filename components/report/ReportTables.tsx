"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { Item, TrendRow, TypeRow } from "@/lib/client-report";
import { baselineFor, figuresOf, interactions, type DatedPost, type FigureKey, type Totals } from "@/lib/post-results";
import { formatById } from "@/lib/formats";

// The Report's tables (phase246), after the agency's own monthly report.
// Every sum is worked out here, so parts and totals always agree.
const num = (n: number) => n.toLocaleString("en-GB");
const one = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-GB");
const label = (f: string | null) => (f ? (formatById(f)?.label ?? f) : "Other");

// A figure has a column once there are any: views and reach before the
// engagement, what makes that up beside it (direct instruction, 26 Dec 2026).
const known = <K extends FigureKey>(rows: Totals[], keys: readonly K[]) => keys.filter((k) => rows.some((t) => t.figures[k] !== undefined));
const extra = (rows: Totals[]) => known(rows, ["views", "reach"] as const);
const EXTRA = { views: "Views", reach: "Reach", likes: "Likes", comments: "Comments", saves: "Saves", shares: "Shares" };
const cell = (n: number | null | undefined) => (n === null || n === undefined ? "–" : num(n));

export function MonthByMonth({ rows }: { rows: TrendRow[] }) {
  if (rows.filter((r) => r.totals.interactions !== null).length < 2) return null;
  const totals = rows.map((r) => r.totals);
  const more = [...extra(totals), ...known(totals, ["likes", "comments", "saves", "shares"] as const)];
  return (
    <section className="rp-sec">
      <div className="rp-sec-h">
        <h2>Month by Month</h2>
      </div>
      <div className="rp-table">
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th className="n">Posts</th>
              {more.map((k) => (
                <th className="n" key={k}>
                  {EXTRA[k]}
                </th>
              ))}
              <th className="n">Total engagement</th>
              <th className="n">Average per post</th>
              <th>Best post</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.since.getTime()}>
                <th scope="row">
                  {r.since.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
                  {/* Said where some have none, or an average reads as all of theirs. */}
                  {r.totals.posts > 0 && r.totals.posts < r.posts && (
                    <small>
                      Figures from {num(r.totals.posts)} of {num(r.posts)} posts
                    </small>
                  )}
                </th>
                <td className="n">{num(r.posts)}</td>
                {more.map((k) => (
                  <td className="n" key={k}>
                    {cell(r.totals.figures[k])}
                  </td>
                ))}
                <td className="n">{cell(r.totals.interactions)}</td>
                <td className="n">{r.totals.average === null ? "–" : one(r.totals.average)}</td>
                <td>{r.best ? `${r.best.name} (${num(interactions(figuresOf(r.best))!)})` : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function WhatWorked({ types, best, all, why }: { types: TypeRow[]; best: Item[]; all: DatedPost[]; why?: ReactNode }) {
  if (types.length < 2 && !best.length) return null;
  const more = extra(types.map((t) => t.totals));
  return (
    <section className="rp-sec">
      <div className="rp-sec-h">
        <h2>What Worked</h2>
      </div>
      {types.length > 1 && (
        <div className="rp-table">
          <table>
            <thead>
              <tr>
                <th>Type of post</th>
                <th className="n">Posts</th>
                {more.map((k) => (
                  <th className="n" key={k}>
                    {EXTRA[k]}
                  </th>
                ))}
                <th className="n">Engagement</th>
                <th className="n">Share of engagement</th>
                <th className="n">Average per post</th>
              </tr>
            </thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.format ?? ""}>
                  <th scope="row">{label(t.format)}</th>
                  <td className="n">{num(t.totals.posts)}</td>
                  {more.map((k) => (
                    <td className="n" key={k}>
                      {cell(t.totals.figures[k])}
                    </td>
                  ))}
                  <td className="n">{num(t.totals.interactions!)}</td>
                  <td className="n">{t.share === null ? "–" : `${Math.round(t.share * 100)}%`}</td>
                  <td className="n">{one(t.totals.average!)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {best.length > 0 && (
        <>
          <h3 className="rp-also">Best Posts</h3>
          <div className="rp-table">
            <table>
              <thead>
                <tr>
                  <th>Post</th>
                  <th>Type</th>
                  <th className="n">Engagement</th>
                  <th className="n">Likes</th>
                  <th className="n">Usual likes</th>
                </tr>
              </thead>
              <tbody>
                {best.map((i) => {
                  const f = figuresOf(i.post);
                  const base = baselineFor({ id: i.post.id, at: i.at!, format: i.post.format, figures: f }, all, "likes");
                  return (
                    <tr key={i.post.id}>
                      <th scope="row">
                        <Link href={`/creatives/${i.post.id}`}>{i.post.name}</Link>
                      </th>
                      <td>{label(i.post.format)}</td>
                      <td className="n">{num(interactions(f)!)}</td>
                      <td className="n">{cell(f.likes)}</td>
                      <td className="n" title={base ? `The average of their ${base.posts} ${base.sameFormat ? "posts in this format" : "posts"} in the 90 days before` : undefined}>
                        {base ? one(base.average) : "–"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {why && (
            <>
              <h3 className="rp-also">Why They Worked</h3>
              {why}
            </>
          )}
        </>
      )}
    </section>
  );
}
