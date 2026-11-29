"use client";

import { useState } from "react";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { useAdminLevers, useSaveLever, type LeverDraft } from "@/hooks/use-levers";
import { LEVER_FRAMEWORKS, type Lever, type LeverFramework } from "@/lib/levers";
import { errorMessage } from "@/lib/errors";

// Frank Admin → Concepts → Lever Library (phase175): the psychology levers
// the concept generator builds on, for every workspace, by framework. Add,
// edit, or switch one off (never deleted, so concepts tagged with it keep
// their tag). Started with Cialdini's six; No Fluff's guides add the rest.
export default function LeverLibraryPage() {
  const { data: levers, isLoading, error } = useAdminLevers();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const save = useSaveLever();

  return (
    <div style={{ maxWidth: 860 }}>
      <SettingsHead
        title="Lever Library"
        description="The psychology levers every workspace's concept generator builds on. A lever switched off isn't offered for new concepts."
      />
      {error && <p className="autherr">{errorMessage(error, "Couldn't load the levers")}</p>}
      {save.error && editing === null && <p className="autherr">{errorMessage(save.error, "Couldn't save that")}</p>}
      <div style={{ marginBottom: 16 }}>
        <button type="button" className="btn primary sm" disabled={editing === "new"} onClick={() => setEditing("new")}>
          Add Lever
        </button>
      </div>
      {editing === "new" && (
        <LeverForm
          onCancel={() => setEditing(null)}
          onSave={(lever) => save.mutateAsync({ lever }).then(() => setEditing(null))}
        />
      )}
      {!isLoading &&
        LEVER_FRAMEWORKS.map((f) => {
          const list = (levers ?? []).filter((l) => l.framework === f.key);
          return (
            <div className="panel lever-panel" key={f.key}>
              <div className="panel-h">
                <b>{f.label}</b>
                <span className="sync">
                  {list.length} {list.length === 1 ? "lever" : "levers"}
                </span>
              </div>
              {list.length === 0 && <p className="kb-empty">Pending</p>}
              {list.map((l) =>
                editing === l.id ? (
                  <LeverForm
                    key={l.id}
                    lever={l}
                    onCancel={() => setEditing(null)}
                    onSave={(lever) => save.mutateAsync({ id: l.id, lever }).then(() => setEditing(null))}
                  />
                ) : (
                  <div className={`srow lever-row${l.active ? "" : " off"}`} key={l.id}>
                    <span className="sl">
                      <b>{l.name}</b>
                      <span>{l.definition}</span>
                    </span>
                    <span className="lever-acts">
                      <button type="button" className="btn sm" onClick={() => setEditing(l.id)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="tog"
                        aria-pressed={l.active}
                        aria-label={`${l.name} on`}
                        disabled={save.isPending}
                        onClick={() => save.mutate({ id: l.id, active: !l.active })}
                      >
                        <i />
                      </button>
                    </span>
                  </div>
                ),
              )}
            </div>
          );
        })}
    </div>
  );
}

function LeverForm({ lever, onSave, onCancel }: { lever?: Lever; onSave: (l: LeverDraft) => Promise<unknown>; onCancel: () => void }) {
  const [framework, setFramework] = useState<LeverFramework>(lever?.framework ?? "cialdini");
  const [name, setName] = useState(lever?.name ?? "");
  const [definition, setDefinition] = useState(lever?.definition ?? "");
  const [applications, setApplications] = useState(lever?.applications ?? "");
  const [examples, setExamples] = useState(lever?.examples ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="panel lever-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setProblem(null);
        try {
          await onSave({ framework, name, definition, applications: applications || null, examples: examples || null });
        } catch (err) {
          setProblem(errorMessage(err, "Couldn't save the lever"));
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="field">
        <label htmlFor="lvFramework">Framework</label>
        <select id="lvFramework" className="bin one" value={framework} onChange={(e) => setFramework(e.target.value as LeverFramework)}>
          {LEVER_FRAMEWORKS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="lvName">Name</label>
        <input id="lvName" className="bin one" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="lvDef">What It Is</label>
        <textarea id="lvDef" className="bin" rows={3} value={definition} onChange={(e) => setDefinition(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="lvApp">
          How Marketing Uses It <span className="hint">(optional)</span>
        </label>
        <textarea id="lvApp" className="bin" rows={2} value={applications} onChange={(e) => setApplications(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="lvEx">
          Examples <span className="hint">(optional)</span>
        </label>
        <textarea id="lvEx" className="bin" rows={2} value={examples} onChange={(e) => setExamples(e.target.value)} />
      </div>
      {problem && <p className="autherr">{problem}</p>}
      <div className="confirm-acts">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={saving}>
          {saving ? "Saving…" : lever ? "Save Lever" : "Add Lever"}
        </button>
      </div>
    </form>
  );
}
