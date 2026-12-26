"use client";

import { useState } from "react";
import { FitTextarea } from "@/components/ui/FitTextarea";
import { analysisLines } from "@/lib/post-results";
import { errorMessage } from "@/lib/errors";

// Frank's words on a report, which the team can change but never has to
// write (decided directly: nothing on the Report is typed in). Words before
// a colon show as a heading.
// A blank line between points while they're edited (direct instruction),
// and none once they're kept.
const linesOf = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const spaced = (text: string) => linesOf(text).join("\n\n");

export function WrittenPoints({
  label,
  text,
  save,
  max,
  empty,
  prose = false,
}: {
  // "Analysis of Rain or Shine", for screen readers.
  label: string;
  text: string;
  save: (text: string) => Promise<unknown>;
  max: number;
  // Said when Frank wrote nothing.
  empty: string;
  // Paragraphs, not points.
  prose?: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lines = analysisLines(text);
  const keep = async () => {
    setSaving(true);
    setError(null);
    try {
      await save(linesOf(editing!).join("\n"));
      setEditing(null);
    } catch (e) {
      setError(errorMessage(e, "Couldn't save that"));
    } finally {
      setSaving(false);
    }
  };

  if (editing !== null) {
    return (
      <div className="rp-notes rp-drafting">
        <FitTextarea aria-label={label} rows={5} maxLength={max} value={editing} onChange={(e) => setEditing(e.target.value)} />
        <p className="an-note">{prose ? "Start each paragraph on a new line." : "Start each point on a new line. Words before a colon show as its heading."}</p>
        {error && <p className="autherr">{error}</p>}
        <div className="rp-acts">
          <button type="button" className="btn sm primary" disabled={saving || !editing.trim()} onClick={keep}>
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
      {lines.length ? (
        <>
          {prose ? (
            linesOf(text).map((l, i) => (
              <p className="rp-para" key={i}>
                {l}
              </p>
            ))
          ) : (
            <ul>
              {lines.map((l, i) => (
                <li key={i}>
                  {l.head && <b>{l.head}: </b>}
                  {l.body}
                </li>
              ))}
            </ul>
          )}
          <div className="rp-acts">
            <button type="button" className="btn sm" onClick={() => setEditing(spaced(text))} aria-label={`Edit: ${label}`}>
              Edit
            </button>
          </div>
        </>
      ) : (
        <p className="rp-none">{empty}</p>
      )}
    </div>
  );
}
