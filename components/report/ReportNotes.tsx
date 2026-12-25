"use client";

import { useState } from "react";
import { useReportNotes, useSaveReportNotes } from "@/hooks/use-client-report";
import { FitTextarea } from "@/components/ui/FitTextarea";
import { SavedTick, useSavedFlash } from "@/components/ui/SavedTick";
import { errorMessage } from "@/lib/errors";

// The team's notes for the next call (phase238), closed each time the
// Report opens, so they aren't on screen when it's shared.
export function ReportNotes({ clientId }: { clientId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rp-sec">
      <div className="rp-sec-h">
        <h2>Notes for the Call</h2>
        <span>Only your team sees these. Closed until you open them, so they&rsquo;re off screen when you share it.</span>
      </div>
      <button type="button" className="btn sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide Notes" : "Show Notes"}
      </button>
      {open && <NotesField clientId={clientId} />}
    </section>
  );
}

function NotesField({ clientId }: { clientId: string }) {
  const { data: saved, error } = useReportNotes(clientId);
  const save = useSaveReportNotes(clientId);
  const { shown, flash } = useSavedFlash();
  const [draft, setDraft] = useState<string | null>(null);
  if (error) return <p className="autherr">{errorMessage(error, "Couldn't load the notes")}</p>;
  if (saved === undefined) return <p className="sub">Frank is working…</p>;
  return (
    <div className="rp-notes">
      <FitTextarea
        aria-label="Notes for the call"
        rows={5}
        maxLength={5000}
        placeholder="What to raise, what they asked last time, what to follow up"
        value={draft ?? saved}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft === null || draft === saved) return;
          // What's typed stays if it can't be saved.
          save.mutate(draft, { onSuccess: () => flash("notes") });
        }}
      />
      <SavedTick show={shown === "notes"} />
      {save.error && <p className="autherr">{errorMessage(save.error, "Couldn't save the notes")}</p>}
    </div>
  );
}
