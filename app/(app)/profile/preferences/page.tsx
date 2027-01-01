"use client";

import { SettingsHead } from "@/components/settings/SettingsHead";
import { useMyProfile, useSetPreference } from "@/hooks/use-my-profile";
import { APPEARANCES, asAppearance } from "@/lib/appearance";
import { asDisplaySize, DISPLAY_SCALES, DISPLAY_SIZES } from "@/lib/display-size";
import { errorMessage } from "@/lib/errors";

// Your own preferences: light or dark (phase261) and how large Frank is
// (phase260), for you alone.
export default function PreferencesPage() {
  const { data: profile, error } = useMyProfile();
  return (
    <div className="pad narrow">
      <SettingsHead title="Preferences" description="How Frank looks for you. Nobody else's changes." />
      {error && <p className="autherr">{errorMessage(error, "Couldn't load your preferences")}</p>}
      {profile && (
        <>
          <Picker
            title="Appearance"
            options={APPEARANCES}
            value={asAppearance(profile.appearance)}
            change={(key) => ({ appearance: key })}
            note="Posts, reports you download and review links are always light."
          />
          <Picker
            title="Size"
            options={DISPLAY_SIZES}
            value={asDisplaySize(profile.display_size)}
            change={(key) => ({ display_size: key })}
            // Its own text size, whichever is in use.
            sample={(key) => (
              <span className="sizepick-aa" style={{ fontSize: 15.2 * DISPLAY_SCALES[key] }} aria-hidden="true">
                Aa
              </span>
            )}
            note="Posts, reports you download and review links stay as they are. A narrow window steps down a size so everything fits, and a phone keeps its own larger text."
          />
        </>
      )}
    </div>
  );
}

function Picker<K extends string>({
  title,
  options,
  value,
  change,
  sample,
  note,
}: {
  title: string;
  options: { key: K; label: string; hint: string }[];
  value: K;
  change: (key: K) => Parameters<ReturnType<typeof useSetPreference>["mutate"]>[0];
  sample?: (key: K) => React.ReactNode;
  note: string;
}) {
  const save = useSetPreference();
  return (
    <section className="panel">
      <div className="panel-h">
        <b>{title}</b>
        {save.isSuccess && !save.isPending && (
          <span className="sync" role="status">
            Saved
          </span>
        )}
      </div>
      <div className="sizepick radios" role="radiogroup" aria-label={title}>
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" className="radio" aria-checked={value === o.key} onClick={() => value !== o.key && save.mutate(change(o.key))}>
            <span className="rd" />
            <span className="sizepick-t">
              <b>{o.label}</b>
              <span>{o.hint}</span>
            </span>
            {sample?.(o.key)}
          </button>
        ))}
      </div>
      <p className="sub sizepick-note">{note}</p>
      {save.error && <p className="autherr">{errorMessage(save.error, "Couldn't save that change")}</p>}
    </section>
  );
}
