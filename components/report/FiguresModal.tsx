"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useSavePostResults } from "@/hooks/use-client-report";
import { cleanFigures, FIGURES } from "@/lib/post-results";
import type { RPost } from "@/lib/client-report";
import { errorMessage } from "@/lib/errors";

// A post's figures typed in from Instagram's own app, for those Frank
// can't read. One Instagram does give is shown, not typed.
export function FiguresModal({ post, clientId, onClose }: { post: RPost; clientId: string; onClose: () => void }) {
  const save = useSavePostResults(clientId);
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIGURES.map((f) => [f.key, post.typed[f.key]?.toString() ?? ""])),
  );
  const submit = () => {
    const typed = cleanFigures(Object.fromEntries(Object.entries(draft).flatMap(([k, v]) => (v.trim() ? [[k, Number(v)]] : []))));
    save.mutate({ postId: post.id, typed }, { onSuccess: onClose });
  };
  return (
    <Modal
      title="Edit Figures"
      onClose={onClose}
      hideCloseButton
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="rp-figures" className="btn primary" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <form
        id="rp-figures"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="sub">Copy these from the post&rsquo;s insights in the Instagram app. Leave out any you don&rsquo;t have.</p>
        <div className="rp-fig-form">
          {FIGURES.map((f) => {
            const read = post.read[f.key];
            const percent = "percent" in f;
            return (
              <div className="field" key={f.key}>
                <label htmlFor={`fig-${f.key}`}>{percent ? `${f.label} (%)` : f.label}</label>
                <input
                  id={`fig-${f.key}`}
                  type="number"
                  inputMode={percent ? "decimal" : "numeric"}
                  min={0}
                  max={percent ? 100 : undefined}
                  step={percent ? 0.1 : 1}
                  value={read ?? draft[f.key]}
                  disabled={read !== undefined}
                  title={read !== undefined ? "Read from Instagram" : undefined}
                  onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                />
              </div>
            );
          })}
        </div>
        {save.error && <p className="autherr">{errorMessage(save.error, "Couldn't save the figures")}</p>}
      </form>
    </Modal>
  );
}
