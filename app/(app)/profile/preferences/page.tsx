"use client";

import { SettingsHead } from "@/components/settings/SettingsHead";
import { useMyProfile, useSetDisplaySize } from "@/hooks/use-my-profile";
import { asDisplaySize, DISPLAY_SCALES, DISPLAY_SIZES } from "@/lib/display-size";
import { errorMessage } from "@/lib/errors";

// Your own preferences (phase260): how large Frank is, for you alone.
export default function PreferencesPage() {
  const { data: profile, error } = useMyProfile();
  const save = useSetDisplaySize();
  const size = asDisplaySize(profile?.display_size);
  return (
    <div className="pad narrow">
      <SettingsHead title="Preferences" description="How Frank looks for you. Nobody else's changes." />
      {error && <p className="autherr">{errorMessage(error, "Couldn't load your preferences")}</p>}
      {profile && (
        <section className="panel">
          <div className="panel-h">
            <b>Size</b>
            {save.isSuccess && !save.isPending && (
              <span className="sync" role="status">
                Saved
              </span>
            )}
          </div>
          <div className="sizepick radios" role="radiogroup" aria-label="Size">
            {DISPLAY_SIZES.map((s) => (
              <button
                key={s.key}
                type="button"
                role="radio"
                className="radio"
                aria-checked={size === s.key}
                onClick={() => size !== s.key && save.mutate(s.key)}
              >
                <span className="rd" />
                <span className="sizepick-t">
                  <b>{s.label}</b>
                  <span>{s.hint}</span>
                </span>
                {/* Its own text size, whichever is in use. */}
                <span className="sizepick-aa" style={{ fontSize: 15.2 * DISPLAY_SCALES[s.key] }} aria-hidden="true">
                  Aa
                </span>
              </button>
            ))}
          </div>
          <p className="sub sizepick-note">Posts, reports you download and review links stay as they are. A narrow window steps down a size so everything fits, and a phone keeps its own larger text.</p>
          {save.error && <p className="autherr">{errorMessage(save.error, "Couldn't save that change")}</p>}
        </section>
      )}
    </div>
  );
}
