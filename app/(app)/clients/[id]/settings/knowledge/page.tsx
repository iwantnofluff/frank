"use client";

import { use, useEffect } from "react";
import { useClientDetail } from "@/hooks/use-client";
import { useKnowledgeEntries } from "@/hooks/use-knowledge-entries";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useMyAgency } from "@/hooks/use-my-agency";
import { KnowledgeSection } from "@/components/knowledge/KnowledgeSection";
import { KNOWLEDGE_SECTIONS, isPendingNote } from "@/lib/knowledge-sections";
import { conceptGateMissing } from "@/lib/concept-gate";
import { conceptsAllowed } from "@/lib/plans";
import { SettingsHead } from "@/components/settings/SettingsHead";

export default function ClientSettingsKnowledgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: client } = useClientDetail(id);
  const { data: agency } = useMyAgency();
  const { data: entries, isLoading, isError } = useKnowledgeEntries(id);
  // knowledge_entries' write policies were already staff-only before this
  // session touched anything — the UI just never matched them. Fails
  // closed while still resolving, same as every other isStaff gate.
  const { isStaff, isPending: isStaffPending } = useIsStaff();
  const confirmedStaff = isStaff && !isStaffPending;

  // Opened from See All on the client's page: to that section once it's
  // there to scroll to.
  const loaded = !isLoading && !isError;
  useEffect(() => {
    if (!loaded || !window.location.hash.startsWith("#kb-")) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [loaded]);

  // An area holding only notes still reading Pending isn't filled: Frank
  // leaves those out (phase172).
  const filledCount = KNOWLEDGE_SECTIONS.filter((s) =>
    entries?.some((e) => e.section === s.key && !isPendingNote(e)),
  ).length;

  // Client Settings → Knowledge (direct instruction: moved here from the
  // rail). The same structure, padding and spacing as Settings' Reference
  // Material: its heading, then the areas stacked as panels.
  return (
    <div className="pad narrow">
      <SettingsHead
        title="Discovery"
        description={`${client?.name ?? "This client"} · ${filledCount} of ${KNOWLEDGE_SECTIONS.length} areas filled${
          filledCount < KNOWLEDGE_SECTIONS.length ? " — this is what determines how much the checks can do" : ""
        }`}
      />

      {isError && (
        <div className="empty">
          <b>Couldn&rsquo;t load the knowledge folder</b>
        </div>
      )}

      {/* The concept generator's brand brain (its brief): which of the
          areas it needs still have nothing written, for the team on a plan
          that has it. */}
      {!isError && !isLoading && confirmedStaff && conceptsAllowed(agency?.plan) && (() => {
        const missing = conceptGateMissing(entries ?? []);
        const label = (key: string) => KNOWLEDGE_SECTIONS.find((s) => s.key === key)?.label ?? key;
        return (
          <div className={`kb-gate${missing.length ? "" : " ready"}`} role="status">
            <b>{missing.length ? "Before Frank can suggest concepts" : "Ready for concepts"}</b>
            {missing.length ? (
              <p>
                Write in{" "}
                {missing.map((key, i) => (
                  <span key={key}>
                    {i > 0 && (i === missing.length - 1 ? " and " : ", ")}
                    <a href={`#kb-${key}`}>{label(key)}</a>
                  </span>
                ))}
                . The concept generator reads them on every request.
              </p>
            ) : (
              <p>Every area the concept generator needs has something written.</p>
            )}
          </div>
        );
      })()}

      {!isError && !isLoading && (
        <div style={{ marginTop: 24 }}>
          {KNOWLEDGE_SECTIONS.map((section) => (
            <KnowledgeSection
              key={section.key}
              clientId={id}
              agencyId={agency?.agencyId}
              sectionKey={section.key}
              label={section.label}
              blurb={section.blurb}
              titleHint={section.titleHint}
              bodyHint={section.bodyHint}
              entries={entries?.filter((e) => e.section === section.key) ?? []}
              isStaff={confirmedStaff}
            />
          ))}
        </div>
      )}
    </div>
  );
}
