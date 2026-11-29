"use client";

import { useState } from "react";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useAgencySettings, useSaveHouseStyle } from "@/hooks/use-agency-settings";
import { seesAllClients } from "@/lib/roles";
import { conceptsAllowed } from "@/lib/plans";
import { DEFAULT_HOUSE_STYLE, HOUSE_STYLE_MAX, houseStyle } from "@/lib/house-style";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { errorMessage } from "@/lib/errors";

// Settings → Knowledge → House Style (phase175): how the workspace writes,
// under each brand's own voice, which wins where they differ (the concept
// generator's brief). Starts as the platform's default; Owners and Admins
// change it, a User reads it.
export default function HouseStylePage() {
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const canEdit = !!me && !me.client_id && seesAllClients(me.role);
  const { data: settings, isPending } = useAgencySettings(agency?.agencyId);
  const save = useSaveHouseStyle(agency?.agencyId);
  const current = houseStyle(settings?.house_style);
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? current;
  const isDefault = !settings?.house_style?.trim();
  const [saved, setSaved] = useState(false);

  return (
    <div className="pad narrow">
      <SettingsHead
        title="House Style"
        description="How your workspace writes, under each client's own Tone of Voice and Client Rules, which win where they differ."
      />
      {agency && !conceptsAllowed(agency.plan) && (
        <p className="msection-d">The concept generator that follows it is on the Agency and Enterprise plans.</p>
      )}
      {!isPending && (
        <div className="panel housestyle">
          <div className="panel-h">
            <b>House Style</b>
            <span className="sync">{isDefault ? "Frank's default" : "Your own"}</span>
          </div>
          <div className="housestyle-b">
            {canEdit ? (
              <>
                <textarea
                  className="bin"
                  rows={9}
                  aria-label="House style"
                  maxLength={HOUSE_STYLE_MAX}
                  value={text}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setSaved(false);
                  }}
                />
                <div className="housestyle-acts">
                  {!isDefault && (
                    <button
                      type="button"
                      className="btn sm"
                      disabled={save.isPending}
                      onClick={() =>
                        save.mutate(null, {
                          onSuccess: () => {
                            setDraft(null);
                            setSaved(true);
                          },
                        })
                      }
                    >
                      Use Frank&rsquo;s Default
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn primary sm"
                    disabled={save.isPending || draft === null || draft.trim() === current}
                    onClick={() =>
                      save.mutate(draft!.trim() === DEFAULT_HOUSE_STYLE ? null : draft, {
                        onSuccess: () => {
                          setDraft(null);
                          setSaved(true);
                        },
                      })
                    }
                  >
                    {save.isPending ? "Saving…" : "Save"}
                  </button>
                  {saved && <span className="sync">Saved</span>}
                </div>
                {save.error && <p className="autherr">{errorMessage(save.error, "Couldn't save the house style")}</p>}
              </>
            ) : (
              <p className="fd-d" style={{ whiteSpace: "pre-wrap" }}>
                {current}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
