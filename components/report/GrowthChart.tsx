"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisTicks, dayKey, type Growth, type Item, type Period } from "@/lib/client-report";
import { FIGURES, figuresOf, interactions, type FigureKey, type Figures } from "@/lib/post-results";

const day = (on: string) => new Date(`${on}T12:00:00`);
const dayMonth = (on: string) => day(on).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const num = (n: number) => n.toLocaleString("en-GB");
const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0");

type Kpi = "followers" | "engagement" | FigureKey;
// What a post's figures can be charted by, besides Engagement.
const CHARTED: FigureKey[] = ["views", "reach", "likes", "comments", "saves", "shares"];
const read = (f: Figures, kpi: Kpi) => (kpi === "engagement" ? (interactions(f) ?? undefined) : kpi === "followers" ? undefined : f[kpi]);

// Instagram over the month, one figure at a time (direct instruction, 26
// Dec 2026). Followers are the account's, saved each day: a line. The rest
// are the posts', so each is a bar on the day it went out; only those
// Instagram has given Frank are there to pick.
export function GrowthChart({ growth, noGrowth, items, period, now }: { growth: Growth | null; noGrowth: string; items: Item[]; period: Period; now: Date }) {
  const [picked, setPicked] = useState<Kpi | null>(null);
  const known = items.map((i) => ({ on: dayKey(i.at!), name: i.post.name, figures: figuresOf(i.post) }));
  const has = (kpi: Kpi) => known.some((k) => read(k.figures, kpi) !== undefined);
  const kpis: { id: Kpi; label: string }[] = [
    { id: "followers", label: "Followers" },
    ...(has("engagement") ? [{ id: "engagement" as const, label: "Engagement" }] : []),
    ...CHARTED.filter(has).map((id) => ({ id, label: FIGURES.find((f) => f.key === id)!.label })),
  ];
  const kpi = picked && kpis.some((k) => k.id === picked) ? picked : (growth ? "followers" : (kpis[1]?.id ?? "followers"));
  const label = kpis.find((k) => k.id === kpi)!.label;

  const posts = known.flatMap((k) => {
    const n = read(k.figures, kpi);
    return n === undefined ? [] : [{ on: k.on, name: k.name, n }];
  });
  const total = posts.reduce((n, p) => n + p.n, 0);
  const days = [...new Set(posts.map((p) => p.on))].sort().map((on) => {
    const its = posts.filter((p) => p.on === on);
    return { on, n: its.reduce((n, p) => n + p.n, 0), what: its.length === 1 ? its[0].name : `${its.length} posts` };
  });
  const end = new Date(Math.min(period.until.getTime() - 1, now.getTime()));

  return (
    <>
      {kpis.length > 1 && (
        <div className="rp-kpis">
          <div className="tray" role="group" aria-label="Show in the chart">
            {kpis.map((k) => (
              <button type="button" key={k.id} aria-pressed={k.id === kpi} onClick={() => setPicked(k.id)}>
                {k.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {kpi !== "followers" ? (
        <>
          <p className="rp-line-t">
            <b>
              {num(total)} {label.toLowerCase()}
            </b>{" "}
            on {posts.length === 1 ? "one post" : `${posts.length} posts`}, by the day each went out.
          </p>
          <Chart key={kpi} name={label} bars points={days} from={dayKey(period.since)} to={dayKey(end)} rows={[...posts].sort((a, b) => b.on.localeCompare(a.on)).map((p) => [`${dayMonth(p.on)} · ${p.name}`, p.n])} rowsOf="post" />
        </>
      ) : growth ? (
        <>
          <p className="rp-line-t">
            <b>{signed(growth.change)} followers</b>: {num(growth.from.followers)} on {dayMonth(growth.from.on)}, {num(growth.to.followers)} on {dayMonth(growth.to.on)}.
          </p>
          <Chart
            key={kpi}
            name={label}
            points={growth.readings.map((r) => ({ on: r.on, n: r.followers }))}
            from={growth.from.on}
            to={growth.to.on}
            rows={[...growth.readings].reverse().map((r) => [dayMonth(r.on), r.followers])}
            rowsOf="day"
          />
        </>
      ) : (
        <p className="rp-none">{noGrowth}</p>
      )}
    </>
  );
}

interface Point {
  on: string; // YYYY-MM-DD
  n: number;
  // The post, for a bar.
  what?: string;
}

// One measure on true dates, so a gap in the days is a longer stretch, not
// a hidden one. The nearest figure shows on hover, or with the arrow keys;
// every figure is in the table beneath.
function Chart({ name, points, bars = false, from, to, rows, rowsOf }: { name: string; points: Point[]; bars?: boolean; from: string; to: string; rows: [string, number][]; rowsOf: "day" | "post" }) {
  const [at, setAt] = useState<number | null>(null);
  const DAY = 86_400_000;
  // Bars have a day's width of their own, so the first and last fit whole.
  const t0 = day(from).getTime() - (bars ? DAY / 2 : 0);
  const span = day(to).getTime() + (bars ? DAY / 2 : 0) - t0 || 1;
  const times = points.map((p) => day(p.on).getTime());
  const values = points.map((p) => p.n);
  const ticks = axisTicks(bars ? 0 : Math.min(...values), Math.max(...values));
  const low = ticks[0];
  const height = ticks[ticks.length - 1] - low;
  // In hundredths of the plot, each way.
  const x = (i: number) => ((times[i] - t0) / span) * 100;
  const y = (n: number) => 100 - ((n - low) / height) * 100;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.n)}`).join("");
  const last = points.length - 1;
  const picked = at === null ? null : Math.min(at, last);

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - box.left) / box.width) * span;
    setAt(times.reduce((best, v, i) => (Math.abs(v - t) < Math.abs(times[best] - t) ? i : best), 0));
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    setAt((i) => Math.max(0, Math.min(last, (i ?? last) + by)));
  };

  return (
    <>
      <div className="rp-chart">
        <div className="rp-y" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ top: `${y(t)}%` }}>
              {num(t)}
            </span>
          ))}
        </div>
        <div
          className="rp-plot"
          tabIndex={0}
          role="img"
          aria-label={
            bars
              ? `${name} by the day each post went out, ${dayMonth(from)} to ${dayMonth(to)}`
              : `${name} from ${num(values[0])} on ${dayMonth(points[0].on)} to ${num(values[last])} on ${dayMonth(points[last].on)}`
          }
          onPointerMove={follow}
          onPointerDown={follow}
          onPointerLeave={() => setAt(null)}
          onFocus={() => setAt((i) => i ?? last)}
          onBlur={() => setAt(null)}
          onKeyDown={step}
        >
          {ticks.map((t) => (
            <i key={t} className="rp-grid" style={{ top: `${y(t)}%` }} />
          ))}
          {bars ? (
            points.map((p, i) => <i key={p.on} className={`rp-bar${picked !== null && picked !== i ? " off" : ""}`} style={{ left: `${x(i)}%`, height: `${100 - y(p.n)}%`, width: `min(22px, ${(DAY / span) * 70}%)` }} />)
          ) : (
            <>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path className="rp-area" d={`${line}L100 100L0 100Z`} />
                <path className="rp-line" d={line} />
              </svg>
              {picked !== null && <i className="rp-cross" style={{ left: `${x(picked)}%` }} />}
              <i className="rp-dot" style={{ left: `${x(picked ?? last)}%`, top: `${y(values[picked ?? last])}%` }} />
            </>
          )}
          {picked !== null && (
            // Kept inside the plot at either end.
            <div className="rp-tip" role="status" style={{ left: `${x(picked)}%`, transform: `translateX(-${x(picked)}%)` }}>
              <b>{num(values[picked])}</b>
              <span>
                {dayMonth(points[picked].on)}
                {points[picked].what && ` · ${points[picked].what}`}
              </span>
            </div>
          )}
        </div>
        <div className="rp-x" aria-hidden="true">
          <span>{dayMonth(from)}</span>
          <span>{dayMonth(to)}</span>
        </div>
      </div>
      <details className="rp-days">
        <summary>Every {rowsOf}&rsquo;s figure</summary>
        <div className="rp-dayswrap">
          <table>
            <thead>
              <tr>
                <th>{rowsOf === "day" ? "Day" : "Post"}</th>
                <th>{name}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([what, n], i) => (
                <tr key={i}>
                  <td>{what}</td>
                  <td>{num(n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
