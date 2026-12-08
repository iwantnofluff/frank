"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { TeamRoleSelect } from "@/components/profile/ProfileFields";
import { useMyProfile, useSetTeamRole } from "@/hooks/use-my-profile";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useTouring } from "@/lib/use-touring";
import { errorMessage } from "@/lib/errors";

// Asked once, of anyone on a team without a role type (phase205, decided
// directly 8 Dec 2026), after Frank Tour if it's running: one question, then
// never again. Changed later on My Profile. A client's people aren't asked.
export function RoleTypePrompt() {
  const { data: profile } = useMyProfile();
  const { isStaff, isPending: staffPending } = useIsStaff();
  const touring = useTouring();
  const update = useSetTeamRole();
  const [role, setRole] = useState("");
  if (!profile || profile.team_role || !isStaff || staffPending || touring) return null;

  return (
    <Modal
      hideCloseButton
      title="What's your role?"
      ariaLabel="Pick your role type"
      size="sm"
      // One question, answered to carry on: nothing closes it.
      onClose={() => {}}
      footer={
        <>
          <div className="grow" />
          <button
            type="button"
            className="btn primary"
            disabled={!role || update.isPending}
            onClick={() => update.mutate(role)}
          >
            {update.isPending ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <p className="sub" style={{ marginTop: 0, marginBottom: 16 }}>
        Pick the kind of work you do. It shows after your name on every project you&rsquo;re on, unless an Owner or Admin sets a role for you
        on one. You can change it on My Profile.
      </p>
      <div className="field">
        <label htmlFor="rtRole">Role type</label>
        <TeamRoleSelect id="rtRole" value={role} onChange={setRole} />
      </div>
      {update.error && <p className="autherr">{errorMessage(update.error, "Couldn't save your role type")}</p>}
    </Modal>
  );
}
