"use client";

import { useStatusList, useAddStatus } from "@/hooks/use-stage-statuses";
import { missingStatuses, nextPosition } from "@/lib/missing-statuses";
import { stageLabel } from "@/lib/stage-labels";
import { errorMessage } from "@/lib/errors";

// Client Settings → Statuses, for a client with its own list (direct
// instruction, 10 Dec 2026): the agency's statuses it doesn't have, as its
// list is a copy agency changes don't reach. Add puts one at the end of its
// stage, hiding its posts if the agency's does; nothing else is changed.
// Shown only while there are some.
export function MissingStatuses({
  agencyId,
  clientId,
  name,
  canManage,
}: {
  agencyId: string;
  clientId: string;
  name: string;
  canManage: boolean;
}) {
  const { data: agency } = useStatusList({ agencyId, clientId: null });
  const { data: own } = useStatusList({ agencyId, clientId });
  const add = useAddStatus({ agencyId, clientId });
  if (!agency || !own) return null;
  const missing = missingStatuses(agency, own);
  if (!missing.length) return null;

  return (
    <section className="panel" aria-label={`Not in ${name}'s statuses`}>
      <div className="panel-h">
        <b>Not in {name}&rsquo;s Statuses</b>
      </div>
      <p className="sub ms-note">Your agency&rsquo;s statuses that {name}&rsquo;s own list doesn&rsquo;t have.</p>
      {missing.map((s) => {
        const adding = add.isPending && add.variables?.stage === s.stage && add.variables.label === s.label;
        return (
          <div className="srow" key={s.id}>
            <span className="sl">
              <b>{s.label}</b>
              <span>
                {stageLabel(s.stage, "scheduled")}
                {s.hides_post ? " · Hides its posts" : ""}
              </span>
            </span>
            {canManage && (
              <button
                type="button"
                className="btn sm"
                aria-label={`Add ${s.label} to ${name}'s statuses`}
                disabled={add.isPending}
                onClick={() =>
                  add.mutate({ stage: s.stage, label: s.label, position: nextPosition(own, s.stage), hides_post: s.hides_post })
                }
              >
                {adding ? "Adding…" : "Add"}
              </button>
            )}
          </div>
        );
      })}
      {add.error && <p className="autherr ms-note">{errorMessage(add.error, "Couldn't add it")}</p>}
    </section>
  );
}
