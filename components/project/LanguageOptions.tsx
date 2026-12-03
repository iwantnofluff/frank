"use client";

import { useClientDetail } from "@/hooks/use-client";
import { languageGroups } from "@/lib/languages";

// A language select's options: the client's starred languages first, then
// the rest A to Z (phase191, direct instruction). With none starred, or
// before the client's loaded, just the list.
export function LanguageOptions({ clientId }: { clientId: string | null | undefined }) {
  const { data: client } = useClientDetail(clientId ?? "");
  const { starred, rest } = languageGroups(client?.starred_languages);
  const options = (list: readonly string[]) =>
    list.map((l) => (
      <option key={l} value={l}>
        {l}
      </option>
    ));
  return (
    <>
      <option value="">—</option>
      {starred.length ? (
        <>
          <optgroup label="Starred">{options(starred)}</optgroup>
          <optgroup label="All Languages">{options(rest)}</optgroup>
        </>
      ) : (
        options(rest)
      )}
    </>
  );
}
