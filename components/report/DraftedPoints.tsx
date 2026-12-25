"use client";

import { useState } from "react";
import { FitTextarea } from "@/components/ui/FitTextarea";
import { AiErrorText } from "@/components/ai/AiErrorText";
import { useDraftAnalysis } from "@/hooks/use-client-report";
import { analysisLines } from "@/lib/post-results";
import { errorMessage } from "@/lib/errors";

// Points as they read on the page: words before a colon are a heading.
export function Points({ text }: { text: string }) {
  return (
    <ul>
      {analysisLines(text).map((l, i) => (
        <li key={i}>
          {l.head && <b>{l.head}: </b>}
          {l.body}
        </li>
      ))}
    </ul>
  );
}

// Frank's words for the client, which the team can change but never has to
// write (decided directly: nothing on the Report is typed in). With a post, Frank can draft them: the draft opens in the box to be read and
// edited, and is kept only on Save.
export function DraftedPoints({
  label,
  text,
  postId,
  save,
  max,
  empty,
}: {
  // "Analysis of Rain or Shine", for screen readers.
  label: string;
  text: string;
  postId?: string;
  save: (text: string) => Promise<unknown>;
  max: number;
  // Said while there's nothing yet.
  empty?: string;
}) {
  const draft = useDraftAnalysis();
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const some = analysisLines(text).length > 0;

  const keep = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await save((editing ?? "").trim());
      setEditing(null);
    } catch (e) {
      setSaveError(errorMessage(e, "Couldn't save that"));
    } finally {
      setSaving(false);
    }
  };

  if (editing !== null) {
    return (
      <div className="rp-notes rp-drafting">
        <FitTextarea aria-label={label} rows={5} maxLength={max} value={editing} onChange={(e) => setEditing(e.target.value)} />
        <p className="an-note">One point on each line. Words before a colon show as its heading.</p>
        {saveError && <p className="autherr">{saveError}</p>}
        <div className="rp-acts">
          <button type="button" className="btn sm primary" disabled={saving} onClick={keep}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn sm" disabled={saving} onClick={() => setEditing(null)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="rp-points">
      {!some && empty && <p className="rp-none rp-empty">{empty}</p>}
      {some && <Points text={text} />}
      <div className="rp-acts">
        {postId && (
          <button type="button" className="btn sm btn-frank" disabled={draft.isPending} onClick={() => draft.mutate(postId, { onSuccess: setEditing })} aria-label={`Draft with Frank: ${label}`}>
            {draft.isPending ? "Frank is writing…" : some ? "Draft Again" : "Draft with Frank"}
          </button>
        )}
        {some && (
          <button type="button" className="btn sm" disabled={draft.isPending} onClick={() => setEditing(text)} aria-label={`Edit: ${label}`}>
            Edit
          </button>
        )}
      </div>
      {draft.error && (
        <p className="autherr">
          <AiErrorText text={errorMessage(draft.error, "Frank couldn't write that")} />
        </p>
      )}
    </div>
  );
}
