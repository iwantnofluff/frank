"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useCreateProject } from "@/hooks/use-create-project";
import { errorMessage } from "@/lib/errors";
import { useSetProjectColumns } from "@/hooks/use-set-project-columns";
import { useProjectTypes, type ProjectType } from "@/hooks/use-project-types";
import { ColumnsDraftEditor, builtInColumns } from "@/components/project/ColumnsDraftEditor";
import { projectColumns, projectStart, typeColumns, withFieldsOnly, type ColumnsDraft } from "@/lib/project-type-columns";

type Delivery = "scheduled" | "continuous";

// Ports frank-prototype.html's #newScrim/#newProjBtn2 (New Project, not the
// New Brief modal — that's #briefScrim/NewBriefModal.tsx, a different
// scrim). On create, the prototype opens the new project's calendar
// (openProject) — this app's equivalent landing spot is the project page
// itself, so navigates there the same way.
export function NewProjectModal({
  clientId,
  onClose,
}: {
  clientId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const createProject = useCreateProject();

  const [name, setName] = useState("");
  const [delivery, setDelivery] = useState<Delivery>("continuous");
  // The workspace's types (phase196, Workspace Settings → Project Types),
  // the kind's first to start.
  const { data: allTypes, isPending: typesPending } = useProjectTypes();
  const types = (allTypes ?? []).filter((t) => t.delivery === delivery);
  const [typeName, setTypeName] = useState<string | null>(null);
  const type: ProjectType | null = types.find((t) => t.name === typeName) ?? types[0] ?? null;
  const [nameError, setNameError] = useState<string | null>(null);
  // The second step, Columns (phase96, direct instruction): the default
  // columns ticked; unticked ones are hidden in the Main Table. Columns of the
  // project's own are added here too, kept until the project is made.
  const [step, setStep] = useState<"details" | "columns">("details");
  const setColumns = useSetProjectColumns();
  const builtIn = builtInColumns(delivery);
  const builtInLabels: Record<string, string> = Object.fromEntries(builtIn.columns.map((c) => [c.key, c.label]));
  // The step's columns, from the type's (decided directly, 6 Dec 2026),
  // every one ticked to start (7 Dec 2026), once Next is pressed, then as
  // changed here; none until then.
  const [draft, setDraft] = useState<ColumnsDraft | null>(null);

  function handleDeliveryChange(next: Delivery) {
    setDelivery(next);
    setTypeName(null);
    // The other kind of project has its own columns.
    setDraft(null);
  }

  function handleTypeChange(next: string) {
    // Only where the columns differ, so a type change elsewhere keeps any
    // edits made in the Columns step.
    const to = types.find((t) => t.name === next);
    if (JSON.stringify(to?.columns ?? null) !== JSON.stringify(type?.columns ?? null)) setDraft(null);
    setTypeName(next);
  }

  function next() {
    if (!name.trim()) {
      setNameError("Give it a name first.");
      return;
    }
    setNameError(null);
    if (!draft) setDraft(projectStart(withFieldsOnly(typeColumns(builtIn.keys, type?.columns ?? null))));
    setStep("columns");
  }

  async function handleSubmit() {
    if (!draft) return;
    const project = await createProject.mutateAsync({
      clientId,
      name: name.trim(),
      type: type?.name ?? "",
      delivery,
    });
    // Frank's columns the type took out, kept unticked for its table's
    // Columns picker.
    const saved = projectColumns(draft, withFieldsOnly(typeColumns(builtIn.keys, type?.columns ?? null)).removed);
    await setColumns.mutateAsync({
      projectId: project.id,
      order: saved.order,
      hidden: saved.hidden,
      labels: saved.labels,
      added: saved.added,
      builtInLabels,
    });
    onClose();
    router.push(`/projects/${project.id}`);
  }

  const submitError = createProject.error
    ? errorMessage(createProject.error, "Couldn't create the project")
    : setColumns.error
      ? errorMessage(setColumns.error, "The project was made, but its columns weren't saved")
      : null;
  const pending = createProject.isPending || setColumns.isPending;
  const shownCount = draft ? draft.order.filter((k) => !draft.hidden.includes(k)).length : 0;

  return (
    <Modal hideCloseButton
      title="New Project"
      size={step === "columns" ? "lg" : "sm"}
      onClose={onClose}
      footer={
        step === "details" ? (
          <>
            <div className="grow" />
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            {/* Once the types are in, so the columns start from the right one. */}
            <button type="button" className="btn primary" disabled={typesPending} onClick={next}>
              Next
            </button>
          </>
        ) : (
          <>
            <span className="grow">
              {shownCount} of {draft?.order.length ?? 0} columns shown
            </span>
            <button type="button" className="btn" onClick={() => setStep("details")}>
              Back
            </button>
            <button type="button" className="btn primary" disabled={pending} onClick={handleSubmit}>
              {pending ? "Creating…" : "Create"}
            </button>
          </>
        )
      }
    >
      {step === "columns" ? (
        <>
          <p className="sub" style={{ marginTop: 0 }}>
            The columns in this project&rsquo;s table: drag to reorder, rename any, untick any it doesn&rsquo;t need
            (a saved view can still show them later), or add its own. This becomes the project&rsquo;s table.
            {type && <> It starts from the {type.name} type&rsquo;s columns (Workspace Settings &rarr; Column Management).</>}
          </p>
          {draft && <ColumnsDraftEditor delivery={delivery} draft={draft} onChange={setDraft} />}
          {submitError && <p className="autherr">{submitError}</p>}
        </>
      ) : (
      <>
      <div className="field">
        <label htmlFor="newName">Project name</label>
        <input
          id="newName"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(null);
          }}
          placeholder={
            delivery === "scheduled" ? "e.g. Social Media Management" : "e.g. Amazon A+"
          }
        />
        {nameError && <p className="autherr">{nameError}</p>}
      </div>

      {/* None when the workspace has removed every type of this kind. */}
      {(typesPending || types.length > 0) && (
        <div className="field">
          <label htmlFor="newType">Type</label>
          <select id="newType" value={type?.name ?? ""} disabled={typesPending} onChange={(e) => handleTypeChange(e.target.value)}>
            {types.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="field">
        <label>How does this work get delivered?</label>
        <div className="kindpick">
          {/* Project first and selected (direct instruction): the base kind,
              Content Planner the one with a schedule. */}
          <button
            type="button"
            className="kopt"
            aria-pressed={delivery === "continuous"}
            onClick={() => handleDeliveryChange("continuous")}
          >
            <span className="kic">
              <svg viewBox="0 0 24 24">
                <path d="M4 6h16M4 12h16M4 18h10" />
                <path d="M17 16l2 2 4-4" />
              </svg>
            </span>
            <span className="kt">
              <b>Project</b>
              <span>
                One-off pieces, approved then handed over. You get a list ordered by
                what is due, by its Due Date.
              </span>
              <span className="keg">Amazon A+ · Website · Emailers · Print and Events</span>
            </span>
          </button>
          <button
            type="button"
            className="kopt"
            aria-pressed={delivery === "scheduled"}
            onClick={() => handleDeliveryChange("scheduled")}
          >
            <span className="kic">
              <svg viewBox="0 0 24 24">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M3 10h18M8 3v4M16 3v4" />
              </svg>
            </span>
            <span className="kt">
              <b>Content Planner</b>
              <span>
                Goes live on a date. You get Table and Calendar views with a planned date
                on every piece.
              </span>
              <span className="keg">Social Media · Paid Campaigns</span>
            </span>
          </button>
        </div>
      </div>

      </>
      )}
    </Modal>
  );
}
