"use client";

import { useState } from "react";
import Link from "next/link";
import { useAiPacks } from "@/hooks/use-ai-credits";
import { TopUpModal } from "./TopUpModal";

// Billing Overview's line for AI top-ups (decided directly, 10 Dec 2026):
// the credits left and Top Up, the same window as Credit Usage's, which
// stays where the packs are listed. Owners and Admins on a paid plan, by
// the page.
export function TopUpRow({ agencyId }: { agencyId: string }) {
  // Just paid: watched until Paddle's notification adds the pack.
  const [waitingFor, setWaitingFor] = useState<number | null>(null);
  const packs = useAiPacks(true, waitingFor !== null);
  const [open, setOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const credits = (packs.data ?? [])
    .filter((p) => new Date(p.expires_at).getTime() > now)
    .reduce((n, p) => n + p.requests - p.used, 0);
  if (waitingFor !== null && (packs.data?.length ?? 0) > waitingFor) setWaitingFor(null);

  return (
    <div className="srow">
      <span className="sl">
        <b>AI top-up credits</b>
        <span>
          {waitingFor !== null ? (
            "Paid. Your requests arrive in a moment."
          ) : (
            <>
              Used once the month&rsquo;s allowance runs out.{" "}
              <Link className="inlink" href="/settings/ai/credit-usage">
                See Credit Usage
              </Link>
            </>
          )}
        </span>
      </span>
      <span className="planval">
        {packs.data ? `${credits.toLocaleString("en")} left` : "…"}
        <button type="button" className="btn sm" onClick={() => setOpen(true)}>
          Top Up
        </button>
      </span>
      {open && (
        <TopUpModal
          agencyId={agencyId}
          onClose={() => setOpen(false)}
          onPaid={() => {
            setOpen(false);
            setWaitingFor(packs.data?.length ?? 0);
          }}
        />
      )}
    </div>
  );
}
