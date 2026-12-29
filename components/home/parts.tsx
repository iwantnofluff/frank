"use client";

import type { ReactNode } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { useAllStatuses } from "@/hooks/use-stage-statuses";
import type { Beside } from "@/hooks/use-post-hover";
import type { HomePost } from "@/lib/home";
import { postStatusIn } from "@/lib/project-statuses";
import { stageColor } from "@/lib/stage-labels";

// What the Dashboard's blocks share.

export const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function Block({ title, tip, sub, side, boxRef, children }: { title: string; tip?: ReactNode; sub?: string; side?: ReactNode; boxRef?: React.Ref<HTMLElement>; children: ReactNode }) {
  return (
    <section className="home-block" ref={boxRef} aria-label={title}>
      <div className="home-block-h">
        <div>
          <h2>
            {title}
            {tip && <InfoTip about={title}>{tip}</InfoTip>}
          </h2>
          {sub && <p className="sub">{sub}</p>}
        </div>
        {side}
      </div>
      {children}
    </section>
  );
}

export interface Hover {
  enter: (p: HomePost, el: Beside) => void;
  leave: () => void;
  close: () => void;
}

// The widest preview, an iPad on its side, with its gap and the window's edge.
const PREVIEW_ROOM = 590;

// Where a row's preview opens: beside its whole block, so the rows above and
// below stay clear to point at (reported directly, 27 Dec 2026). With no
// room for that (a narrow window), beside every title in the list, and the
// pointer goes through it to the rows it's over.
function besideList(row: HTMLElement): Beside {
  const own = row.getBoundingClientRect();
  const block = row.closest(".home-block")!.getBoundingClientRect();
  const at = (left: number, right: number) => () => new DOMRect(left, own.top, right - left, own.height);
  if (Math.max(block.left, window.innerWidth - block.right) >= PREVIEW_ROOM) return { getBoundingClientRect: at(block.left, block.right) };
  const words = [...row.closest("ul")!.querySelectorAll(".home-what > b, .home-said, .home-on")].map((e) => e.getBoundingClientRect());
  return { getBoundingClientRect: at(Math.min(...words.map((w) => w.left)), Math.max(...words.map((w) => w.right))), through: true };
}

// A row's preview opens from its title or text only, not its pills, date or
// blank space (direct instruction, 27 Dec 2026).
const WORDS = "b, small, .home-who, .home-said";
export const overWords = (p: HomePost, hover: Hover) => (e: React.MouseEvent<HTMLElement>) => {
  if ((e.target as Element).closest(WORDS)) hover.enter(p, besideList(e.currentTarget));
  else hover.leave();
};

// A post's status as the tables' pill says it: "2a. In Progress (Content)".
export function useStageOf() {
  const { data: statuses } = useAllStatuses();
  return (p: HomePost) => postStatusIn(p, statuses, p.project.delivery);
}

export function StatusPill({ post }: { post: HomePost }) {
  const stageOf = useStageOf();
  return (
    <span className="stg" style={{ background: stageColor(post.stage, post.exception) }}>
      {stageOf(post)}
    </span>
  );
}

export function More({ n, shown, every, onToggle }: { n: number; shown: number; every: boolean; onToggle: () => void }) {
  if (n <= shown) return null;
  return (
    <button type="button" className="btn sm home-more" onClick={onToggle}>
      {every ? "Show Fewer" : `Show All ${n}`}
    </button>
  );
}
