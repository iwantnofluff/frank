"use client";

import type { CreativeRow } from "@/hooks/use-creative";
import { formatById, numberSlides, postFormats } from "@/lib/formats";
import { FormatChips } from "@/components/project/FormatChips";
import { MissingContent } from "@/components/project/MissingContent";
import { ReferenceLinks } from "@/components/project/ReferenceLinks";
import { useDesignerNotes } from "@/hooks/use-designer-notes";
import { NotesText } from "@/components/creative-review/NotesText";
import { ConceptText } from "@/components/creative-review/ConceptText";

// Informational only, on this page — editing the brief now happens in
// CreativeModal's Brief tab (the single entry point that replaced New
// Brief / Upload or Edit / Draft from Brief as three separate buttons).
// Mirrors that tab's own fields, but as plain read-only text throughout —
// no inputs, no textareas, nothing styled as an editable field box.
// Selection (which of Brief/Content/Checks/Feed Preview shows) is the
// page's own ReviewNav now, not a per-panel accordion.
export function BriefPanel({
  creative,
  teamNames,
  onAddConcept,
}: {
  creative: CreativeRow;
  teamNames: string[];
  // Opens the Edit window at the Concept; the team's only.
  onAddConcept?: () => void;
}) {
  // Notes for Designer (direct instruction): the post's overall note, and
  // one per image on a multi-image post. The team's only (phase112): a
  // Client reads none, and the section doesn't show.
  const { data: notes } = useDesignerNotes(creative.id);
  const overallNote = notes?.overall.trim() ?? "";
  const slideNotes = notes?.slides ?? [];

  return (
    <BriefFields
      name={creative.name}
      formats={postFormats(creative)}
      delivery={creative.projects?.delivery ?? "scheduled"}
      scheduledAt={creative.scheduled_at}
      dueOn={creative.due_on}
      publishOn={creative.publish_on}
      teamNames={teamNames}
      concept={creative.concept}
      onAddConcept={onAddConcept}
      referenceUrls={creative.reference_urls}
      slideText={creative.slide_text ?? []}
      slideCount={creative.slide_count}
    >
      {(overallNote || slideNotes.some((n) => n.trim())) && (
        <div className="bsec">
          <div className="bl">Notes for Designer</div>
          {overallNote && (
            <p className="fd-d">
              <NotesText text={overallNote} />
            </p>
          )}
          {slideNotes.map((note, i) =>
            note.trim() ? (
              <p className="fd-d" key={i}>
                {numberSlides(slideNotes, creative.slide_count) && <b>Slide {i + 1}: </b>}
                {note}
              </p>
            ) : null,
          )}
        </div>
      )}
    </BriefFields>
  );
}

// The brief as read-only text, from plain values: the post's page above,
// and the review link, which has no session to read the post with.
export function BriefFields({
  name,
  formats,
  delivery,
  scheduledAt,
  dueOn,
  publishOn,
  teamNames,
  concept,
  onAddConcept,
  referenceUrls,
  slideText,
  slideCount,
  children,
}: {
  name: string;
  formats: string[];
  delivery: "scheduled" | "continuous";
  scheduledAt: string | null;
  dueOn: string | null | undefined;
  publishOn: string | null | undefined;
  teamNames: string[];
  concept: string | null | undefined;
  onAddConcept?: () => void;
  referenceUrls: string[] | null | undefined;
  // On the post itself (phase57), not a copy version.
  slideText: string[];
  slideCount: number | null | undefined;
  children?: React.ReactNode;
}) {
  // Each content type once, in the order its formats were chosen.
  const categories = [...new Set(formats.map((id) => formatById(id)?.category).filter(Boolean))];

  return (
    <div className="brief open reviewpanel briefsheet">
      <div className="bf-b" style={{ display: "block" }}>
      <div className="bsec">
        <div className="bl">What Is It Called?</div>
        <p className="fd-d brief-name">{name}</p>
      </div>

      <div className="bsec">
        <div className="bl">Content Type</div>
        <p className="fd-d">{categories.length ? categories.join(" + ") : "—"}</p>
      </div>

      <div className="bsec">
        <div className="bl">Format</div>
        {/* As pills, as in the tables (direct instruction). */}
        {formats.length ? <FormatChips ids={formats} /> : <p className="fd-d">—</p>}
      </div>

      {delivery === "scheduled" ? (
        <div className="bsec">
          <div className="bl">Planned Date</div>
          <p className="fd-d">
            {scheduledAt
              ? new Date(scheduledAt).toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "—"}
          </p>
        </div>
      ) : (
        <>
          {/* When the work is due, and when it goes live (phase140). */}
          <div className="bsec">
            <div className="bl">Due Date</div>
            <p className="fd-d">
              {dueOn ? new Date(`${dueOn}T00:00:00`).toLocaleDateString("en-GB") : "—"}
            </p>
          </div>
          <div className="bsec">
            <div className="bl">Planned Date</div>
            <p className="fd-d">
              {publishOn ? new Date(`${publishOn}T00:00:00`).toLocaleDateString("en-GB") : "—"}
            </p>
          </div>
        </>
      )}

      <div className="bsec">
        <div className="bl">Team</div>
        {/* As in the Edit window (direct instruction). */}
        {teamNames.length ? (
          <div className="teampick">
            {teamNames.map((name, i) => (
              <span className="tchip plain" key={i}>
                {name}
              </span>
            ))}
          </div>
        ) : (
          <p className="fd-d">Nobody yet</p>
        )}
      </div>

      <div className="bsec">
        <div className="bl">Concept</div>
        {/* Not written yet: the table's Add pill, for the team (direct
            instruction). A client and a review link get the dash. */}
        <p className="fd-d">
          {concept?.trim() ? (
            <ConceptText text={concept} />
          ) : (
            <MissingContent expected={!!onAddConcept} onFill={onAddConcept} addLabel="Concept" />
          )}
        </p>
      </div>

      <div className="bsec">
        <div className="bl">References</div>
        {referenceUrls?.length ? (
          <p className="fd-d fd-refs">
            <ReferenceLinks urls={referenceUrls} className="fd-ref" />
          </p>
        ) : (
          <p className="fd-d">—</p>
        )}
      </div>

      <div className="bsec">
        <div className="bl">Text on image</div>
        {slideText.length > 0 && !numberSlides(slideText, slideCount) ? (
          <p className="fd-d">{slideText[0] || "—"}</p>
        ) : slideText.length > 0 ? (
          slideText.map((text, i) => (
            <p className="fd-d" key={i}>
              <b>Slide {i + 1}: </b>
              {text || "—"}
            </p>
          ))
        ) : (
          <p className="fd-d">—</p>
        )}
      </div>

      {children}
      </div>
    </div>
  );
}
