"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisTicks, type DailyCount } from "@/lib/client-report";

const day = (on: string) => new Date(`${on}T12:00:00`);
const dayMonth = (on: string) => day(on).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const num = (n: number) => n.toLocaleString("en-GB");

// Followers day by day: one line on true dates, so a gap in the days saved
// is a longer stretch, not a hidden one. The nearest day's figure shows on
// hover, or with the arrow keys; every figure is in the table beneath.
export function FollowersChart({ readings }: { readings: DailyCount[] }) {
  const [at, setAt] = useState<number | null>(null);
  const times = readings.map((r) => day(r.on).getTime());
  const t0 = times[0];
  const span = times[times.length - 1] - t0 || 1;
  const values = readings.map((r) => r.followers);
  const ticks = axisTicks(Math.min(...values), Math.max(...values));
  const low = ticks[0];
  const height = ticks[ticks.length - 1] - low;
  // In hundredths of the plot, each way.
  const x = (i: number) => ((times[i] - t0) / span) * 100;
  const y = (n: number) => 100 - ((n - low) / height) * 100;
  const line = readings.map((r, i) => `${i ? "L" : "M"}${x(i)} ${y(r.followers)}`).join("");
  const last = readings.length - 1;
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
          aria-label={`Followers from ${num(values[0])} on ${dayMonth(readings[0].on)} to ${num(values[last])} on ${dayMonth(readings[last].on)}`}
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
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="rp-area" d={`${line}L100 100L0 100Z`} />
            <path className="rp-line" d={line} />
          </svg>
          {picked !== null && <i className="rp-cross" style={{ left: `${x(picked)}%` }} />}
          <i className="rp-dot" style={{ left: `${x(picked ?? last)}%`, top: `${y(values[picked ?? last])}%` }} />
          {picked !== null && (
            // Kept inside the plot at either end.
            <div className="rp-tip" role="status" style={{ left: `${x(picked)}%`, transform: `translateX(-${x(picked)}%)` }}>
              <b>{num(values[picked])}</b>
              <span>{dayMonth(readings[picked].on)}</span>
            </div>
          )}
        </div>
        <div className="rp-x" aria-hidden="true">
          <span>{dayMonth(readings[0].on)}</span>
          <span>{dayMonth(readings[last].on)}</span>
        </div>
      </div>
      <details className="rp-days">
        <summary>Every day&rsquo;s figure</summary>
        <div className="rp-dayswrap">
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Followers</th>
              </tr>
            </thead>
            <tbody>
              {[...readings].reverse().map((r) => (
                <tr key={r.on}>
                  <td>{dayMonth(r.on)}</td>
                  <td>{num(r.followers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
