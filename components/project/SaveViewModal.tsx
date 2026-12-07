"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";

// Used both to save the current column layout as a brand-new view and to
// rename the currently active one — same shape (a name field, a
// Cancel/Save footer), so one small modal covers both rather than two
// near-identical components. From Views +, it also offers the person's own
// views not on this project yet, to add (phase199, decided directly 7 Dec
// 2026): one view, on each project it's added to.
export function SaveViewModal({
  mode,
  initialName,
  existingNames,
  submitError,
  isSaving,
  onCancel,
  onSave,
  myViews,
  onAddExisting,
  adding,
}: {
  mode: "create" | "rename";
  initialName: string;
  existingNames: string[];
  submitError?: string | null;
  isSaving?: boolean;
  onCancel: () => void;
  // Private (phase200): seen by its maker only; a new view's choice.
  onSave: (name: string, isPrivate: boolean) => void;
  // Views +: my views not on this project yet.
  myViews?: { id: string; name: string }[];
  onAddExisting?: (id: string) => void;
  // The one being added.
  adding?: string | null;
}) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  // Public to start (decided directly, 7 Dec 2026).
  const [isPrivate, setIsPrivate] = useState(false);

  function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give this view a name.");
      return;
    }
    if (existingNames.some((n) => n.toLowerCase() === trimmed.toLowerCase())) {
      setError("A view with this name already exists.");
      return;
    }
    onSave(trimmed, isPrivate);
  }

  return (
    <Modal hideCloseButton
      title={mode === "create" ? "Save As New View" : "Rename View"}
      size="sm"
      onClose={onCancel}
      footer={
        <>
          <div className="grow" />
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn primary" disabled={isSaving} onClick={handleSave}>
            {isSaving ? "Saving…" : mode === "create" ? "Save" : "Rename"}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="viewName">View Name</label>
        <input
          id="viewName"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Raj Test"
          autoFocus
        />
        {error && <p className="autherr">{error}</p>}
      </div>
      {mode === "create" && (
        <div className="view-private-f">
          <label className="intog view-private">
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
            Private
          </label>
          <p className="sub">Only you see a private view. A public one is seen by the team on each project it&rsquo;s on.</p>
        </div>
      )}
      {mode === "create" && (
        <p className="sub" style={{ marginTop: 0 }}>
          Saved on this project. To use it on your other projects, add it from their + or from My Profile &rarr; My Views.
        </p>
      )}
      {mode === "create" && myViews && onAddExisting && (
        <div className="addviews" role="group" aria-label="Your views">
          <div className="msection-h">Or add one of your views</div>
          {myViews.length === 0 ? (
            <p className="sub" style={{ margin: 0 }}>
              None to add: your views for this kind of project are all here already, or you haven&rsquo;t saved one yet.
            </p>
          ) : (
            myViews.map((v) => {
              const taken = existingNames.some((n) => n.toLowerCase() === v.name.toLowerCase());
              return (
                <div className="addview-row" key={v.id}>
                  <span className="addview-n">{v.name}</span>
                  {taken ? (
                    <span className="addview-note">A view here has this name</span>
                  ) : (
                    <button type="button" className="btn sm" disabled={!!adding} onClick={() => onAddExisting(v.id)} aria-label={`Add ${v.name}`}>
                      {adding === v.id ? "Adding…" : "Add"}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
      {submitError && <p className="autherr">{submitError}</p>}
    </Modal>
  );
}
