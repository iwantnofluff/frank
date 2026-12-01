import { stageColor, stageLabel } from "@/lib/stage-labels";
import type { FeedTileState } from "@/lib/post-live";

// A feed tile's stage, as the project table's Status pill and the Review
// page's stage switch show it (direct instruction): its number and name,
// solid in the stage's colour with white words. The same pill on the
// Review page's Feed Preview and a review link's Feed.
export function StagePill({ stage }: { stage: number }) {
  return (
    <span className="stagepill stg" style={{ background: stageColor(stage, null) }}>
      <span className="no">{stage}.</span>
      {stageLabel(stage, "scheduled")}
    </span>
  );
}

// A planned Feed tile's label (direct instruction, 1 Dec 2026: "Live"
// misled): Scheduled at Live until its date, Live once it's really out,
// Not found on Instagram when it's due and the connected account hasn't
// got it; otherwise its stage (lib/post-live.ts feedTileState).
export function FeedStateLabel({ state, stage }: { state: FeedTileState; stage: number }) {
  if (state === "live") return <span className="stagepill stg live">Live</span>;
  if (state === "scheduled") return <span className="stagepill stg sched">Scheduled</span>;
  if (state === "missing") return <span className="stagepill stg missing">Not found on Instagram</span>;
  return <StagePill stage={stage} />;
}
