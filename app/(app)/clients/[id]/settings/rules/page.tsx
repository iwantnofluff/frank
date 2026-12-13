"use client";

import { use } from "react";
import { useClientDetail } from "@/hooks/use-client";
import { useKnowledgeEntries } from "@/hooks/use-knowledge-entries";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useMyAgency } from "@/hooks/use-my-agency";
import { KnowledgeSection } from "@/components/knowledge/KnowledgeSection";
import { RULES_SECTIONS } from "@/lib/knowledge-sections";
import { SettingsHead } from "@/components/settings/SettingsHead";

// Client Settings → Knowledge → Rules (decided directly, 13 Dec 2026; were
// Client Rules, an area of Discovery, phase217): Language, Copy and
// Creative, each a set of notes as Discovery's areas are. Frank never
// breaks them, and reads them when drafting, proofreading and checking.
// The team writes them; the client's own people read them.
export default function ClientSettingsRulesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: client } = useClientDetail(id);
  const { data: agency } = useMyAgency();
  const { data: entries, isLoading, isError } = useKnowledgeEntries(id);
  const { isStaff, isPending: isStaffPending } = useIsStaff();
  const confirmedStaff = isStaff && !isStaffPending;

  return (
    <div className="pad narrow">
      <SettingsHead
        title="Rules"
        description={`${client?.name ?? "This client"} · How the client writes, and what its copy and creative always and never do. Frank never breaks them, and checks against them.`}
      />

      {isError && (
        <div className="empty">
          <b>Couldn&rsquo;t load the rules</b>
        </div>
      )}

      {!isError && !isLoading && (
        <div style={{ marginTop: 24 }}>
          {RULES_SECTIONS.map((section) => (
            <KnowledgeSection
              key={section.key}
              clientId={id}
              agencyId={agency?.agencyId}
              sectionKey={section.key}
              label={section.label}
              blurb={section.blurb}
              titleHint={section.titleHint}
              bodyHint={section.bodyHint}
              titlePrefix={section.titlePrefix}
              entries={entries?.filter((e) => e.section === section.key) ?? []}
              isStaff={confirmedStaff}
            />
          ))}
        </div>
      )}
    </div>
  );
}
