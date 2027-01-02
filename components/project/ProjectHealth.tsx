"use client";

import { itemWord } from "@/lib/item-word";
import type { ReactNode } from "react";
import { useProjectHealth } from "@/hooks/use-month-health";
import type { HealthSeed } from "@/lib/health-seed";
import type { HealthPart } from "@/lib/project-health";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const PULSE = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 12h4l3-7 4 14 3-7h4" />
  </svg>
);

const show = (p: HealthPart, n: number | null) =>
  n === null ? "—" : p.kind === "share" ? `${Math.round(n * 100)}%` : n < 1 ? n.toFixed(2) : n.toFixed(1);

// Its card under the pill, or over it where the window ends first and there's
// the room.
const place = (e: React.SyntheticEvent<HTMLDivElement>) => {
  const el = e.currentTarget;
  const card = el.querySelector<HTMLElement>(".health-card");
  if (!card) return;
  const { top, bottom } = el.getBoundingClientRect();
  const needs = card.offsetHeight + 16;
  el.toggleAttribute("data-up", bottom + needs > window.innerHeight && top > needs);
};

// A project's health for the month shown (decided directly, 14 Dec 2026):
// one score out of 100 beside the month, its colour green at or above the
// workspace, amber a little under, red well under; pointing at it shows the
// parts (lib/project-health.ts). The team's only. Nothing until the month
// has posts planned in it. In a list of projects (the client's page, direct
// instruction, 18 Dec 2026), under a Health heading: the number alone, and
// `empty` for a month with nothing planned.
export function ProjectHealth({
  projectId,
  projectName,
  month,
  inList = false,
  empty = null,
  expected = false,
  delivery = "scheduled",
  sent,
}: {
  projectId: string;
  projectName: string;
  month: Date;
  inList?: boolean;
  empty?: ReactNode;
  // The project is known to have posts planned that month: the pill's place
  // is held while the score loads, so nothing beside it moves.
  expected?: boolean;
  // What its pieces are called: posts, or a Project's assets.
  delivery?: "scheduled" | "continuous";
  // Its score, sent with its page (lib/health-seed.ts).
  sent?: Promise<HealthSeed | null>;
}) {
  const word = itemWord(delivery);
  const { data: health, isPending } = useProjectHealth(projectId, month, sent);

  const monthName = `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;
  if (isPending && expected) {
    return (
      <div className="health" aria-label={`Health for ${monthName}, loading`}>
        <span className="health-pill">
          {PULSE}
          {/* As wide as a score. */}
          Health <span className="health-wait" aria-hidden="true" />
        </span>
      </div>
    );
  }
  if (!health || health.planned === 0) return <>{empty}</>;
  return (
    <div className="health" tabIndex={0} onPointerEnter={place} onFocus={place} aria-label={`Health for ${monthName}: ${health.score ?? "not yet measured"}`}>
      <span className={`health-pill${health.tone ? ` ${health.tone}` : ""}`}>
        {PULSE}
        {inList ? health.score ?? "—" : `Health ${health.score ?? "—"}`}
      </span>
      <div className="health-card" role="tooltip">
        <b>Health, {monthName}</b>
        <p>
          {health.planned} {health.planned === 1 ? word.lower : word.manyLower} planned, {health.due} due so far, {health.onTime} approved on time. Each part
          against the workspace&rsquo;s work that month: 75 is level with it.
        </p>
        {/* A grid, not a table: the page's own table stays the first. */}
        <div className="health-grid">
          <span className="health-head" />
          {/* The project by name, not "This" (direct instruction, 14 Dec
              2026), cut short when long. */}
          <span className="health-head health-name" title={projectName}>
            {projectName}
          </span>
          <span className="health-head">Workspace</span>
          <span className="health-head">Score</span>
          {health.parts.map((p) => (
            <div key={p.key} className={`health-row${p.score === null ? " health-none" : ""}`}>
              <span>
                {p.label} <span className="health-w">{p.weight}%</span>
              </span>
              <span>{show(p, p.mine)}</span>
              <span>{show(p, p.average)}</span>
              <span className={p.score === null ? "" : p.score >= 75 ? "good" : p.score >= 55 ? "fair" : "poor"}>{p.score ?? "—"}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
