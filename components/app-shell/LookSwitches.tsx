"use client";

import { useMyProfile, useSetPreference } from "@/hooks/use-my-profile";
import { asDisplaySize, DISPLAY_SIZES } from "@/lib/display-size";
import { errorMessage } from "@/lib/errors";
import { useDark } from "./Appearance";
import { useRoomForSizes } from "./DisplaySize";

// Light or dark, and how large Frank is, from your picture's menu (direct
// instruction, 1 Jan 2027): the same settings as My Profile's Preferences.
// Light and dark is on a phone too, where Preferences isn't.

// It shows what's on screen now: someone matching their device keeps that
// until they press the other one.
export function LightDarkSwitch() {
  const dark = useDark();
  const save = useSetPreference();
  return (
    <LookRow
      label="Light/Dark"
      value={dark ? "dark" : "light"}
      onPick={(key) => save.mutate({ appearance: key })}
      error={save.error}
      options={[
        {
          key: "light",
          label: "Light",
          icon: (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 3v2.2M12 18.8v2.2M3 12h2.2M18.8 12H21M5.64 5.64l1.55 1.55M16.81 16.81l1.55 1.55M18.36 5.64l-1.55 1.55M7.19 16.81l-1.55 1.55" />
            </svg>
          ),
        },
        {
          key: "dark",
          label: "Dark",
          icon: (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z" />
            </svg>
          ),
        },
      ]}
    />
  );
}

// Three As, each larger. Not where a larger size wouldn't show: a phone or
// a narrow window keeps its own.
export function SizeSwitch() {
  const { data: profile } = useMyProfile();
  const save = useSetPreference();
  const room = useRoomForSizes();
  if (!room || !profile) return null;
  return (
    <LookRow
      label="Size"
      value={asDisplaySize(profile.display_size)}
      onPick={(key) => save.mutate({ display_size: key })}
      error={save.error}
      options={DISPLAY_SIZES.map((s) => ({
        key: s.key,
        label: s.label,
        icon: (
          <span className={`look-a ${s.key}`} aria-hidden="true">
            A
          </span>
        ),
      }))}
    />
  );
}

function LookRow<K extends string>({
  label,
  options,
  value,
  onPick,
  error,
}: {
  label: string;
  options: { key: K; label: string; icon: React.ReactNode }[];
  value: K;
  onPick: (key: K) => void;
  error: unknown;
}) {
  const at = options.findIndex((o) => o.key === value);
  return (
    <>
      <div className="cpr lookrow">
        <span className="cn">{label}</span>
        <span className="lookswitch" role="group" aria-label={label}>
          <span className="look-on" style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${at * 100}%)` }} />
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="menuitemradio"
              aria-checked={o.key === value}
              aria-label={o.label}
              title={o.label}
              onClick={() => o.key !== value && onPick(o.key)}
            >
              {o.icon}
            </button>
          ))}
        </span>
      </div>
      {!!error && <p className="autherr lookerr">{errorMessage(error, "Couldn't save that change")}</p>}
    </>
  );
}
