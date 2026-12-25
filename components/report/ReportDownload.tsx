"use client";

import { useCallback, useState } from "react";
import { flushSync } from "react-dom";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useAgencySettings } from "@/hooks/use-agency-settings";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { useClientLogoUrl } from "@/hooks/use-client-logo-url";

// Download PDF (decided directly, 25 Dec 2026): the client's copy is the
// Report as it is on the page, laid out for A4 by the print styles in
// globals.css and saved by the browser itself, so its words stay words.

// Every post's picture in, or what's there after a while: a picture that
// won't load mustn't stop the rest.
const LONGEST_MS = 12_000;
async function picturesIn() {
  const until = Date.now() + LONGEST_MS;
  const waiting = () =>
    [...document.querySelectorAll<HTMLElement>(".report .rp-art:not(.artmini-none), .report .rp-cover-logo")].some((el) => {
      if (el.querySelector("video")) return false;
      const img = el.querySelector("img");
      if (img) img.loading = "eager";
      return !img?.complete;
    });
  do await new Promise((r) => setTimeout(r, 100));
  while (waiting() && Date.now() < until);
}

export function useDownload(name: string) {
  const [printing, setPrinting] = useState(false);
  const download = useCallback(async () => {
    // Everything on the page first: no "Show All" in a document.
    flushSync(() => setPrinting(true));
    await picturesIn();
    const was = document.title;
    // The file's name.
    document.title = name;
    const done = () => {
      document.title = was;
      setPrinting(false);
    };
    window.addEventListener("afterprint", done, { once: true });
    window.print();
  }, [name]);
  return { printing, download };
}

// A CSS string of anything someone might have typed.
const quoted = (t: string) => `"${t.replace(/[^\p{L}\p{N} .,'&()·-]/gu, "")}"`;

// Its first page, and the foot of the others; neither shows on screen.
export function ReportCover({ clientId, clientName, month, project }: { clientId: string; clientName: string; month: string; project: string | null }) {
  const { data: agency } = useMyAgency();
  const { data: settings } = useAgencySettings(agency?.agencyId);
  const { data: urls } = useAvatarUrls([settings?.logo_asset_id]);
  const logo = settings?.logo_asset_id ? urls?.[settings.logo_asset_id] : undefined;
  const theirs = useClientLogoUrl(clientId);
  return (
    <div className="rp-cover">
      <style>{`@page { size: A4; margin: 15mm 15mm 18mm; @bottom-left { content: ${quoted(`${agency?.name ?? ""} · ${clientName} · ${month}`)}; font: 8pt sans-serif; color: #6b7785; } @bottom-right { content: counter(page); font: 8pt sans-serif; color: #6b7785; } } @page :first { @bottom-left { content: ""; } @bottom-right { content: ""; } }`}</style>
      {logo && (
        <span className="rp-cover-logo">
          {/* eslint-disable-next-line @next/next/no-img-element -- a kept copy or a signed URL */}
          <img src={logo} alt="" />
        </span>
      )}
      <div>
        {theirs && (
          <span className="rp-cover-logo theirs">
            {/* eslint-disable-next-line @next/next/no-img-element -- a kept copy or a signed URL */}
            <img src={theirs} alt="" />
          </span>
        )}
        <p className="rp-cover-t">{clientName}</p>
        <p className="rp-cover-m">{month} Report</p>
        {project && <p className="rp-cover-p">{project}</p>}
      </div>
      <p className="rp-cover-p">Prepared by {agency?.name}</p>
    </div>
  );
}
