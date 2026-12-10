"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useBuyAiPack } from "@/hooks/use-ai-credits";
import { AI_PACKS } from "@/lib/ai/credits";
import { errorMessage } from "@/lib/errors";

const num = (n: number) => n.toLocaleString("en");

// Settings → Credit Usage → Top Up (phase207, decided directly 10 Dec
// 2026): the three packs, then Paddle's checkout. Owners and Admins on a
// paid plan, by the page.
export function TopUpModal({ agencyId, onClose, onPaid }: { agencyId: string; onClose: () => void; onPaid: () => void }) {
  const [requests, setRequests] = useState<number>(AI_PACKS[1].requests);
  const buy = useBuyAiPack(agencyId);

  async function handleBuy() {
    const result = await buy.mutateAsync(requests);
    if (result === "paid") onPaid();
  }

  return (
    <Modal
      hideCloseButton
      title="Top Up AI Requests"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <div className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn primary" disabled={buy.isPending} onClick={() => handleBuy().catch(() => {})}>
            {buy.isPending ? "Opening checkout…" : "Continue to Payment"}
          </button>
        </>
      }
    >
      <p className="sub" style={{ marginBottom: 10 }}>
        A pack is used once the month&rsquo;s allowance runs out, and carries over from month to month. It expires 12
        months after you buy it.
      </p>
      <div className="radios" role="radiogroup" aria-label="Pack">
        {AI_PACKS.map((p) => (
          <button
            key={p.requests}
            type="button"
            role="radio"
            className="radio"
            aria-checked={requests === p.requests}
            onClick={() => setRequests(p.requests)}
          >
            <span className="rd" />
            <span>
              <b>{num(p.requests)} requests</b>
              <span>
                ${p.price} · ${(p.price / p.requests).toFixed(2)} a request
              </span>
            </span>
          </button>
        ))}
      </div>
      {buy.error && <p className="autherr">{errorMessage(buy.error, "Couldn't start the checkout")}</p>}
    </Modal>
  );
}
