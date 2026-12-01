"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BRAND } from "@/lib/brand";
import { LINK_HELP, type LinkHelpBlock } from "@/lib/link-help";
import { HelpIcon } from "@/components/app-shell/icons";

// Help on a review link (decided directly, 1 Dec 2026): the "?" at the top
// right, opening the team's help panel's look from the right with the
// link's own four articles (lib/link-help.ts). No search, Ask Frank or Show
// Me: those are about Frank as a whole, for the team signed in.
export function LinkHelp() {
  const [open, setOpen] = useState(false);
  const [articleId, setArticleId] = useState<string | null>(null);
  const article = articleId ? LINK_HELP.find((a) => a.id === articleId) : null;

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="rv-help"
        aria-label="Help"
        title="Help"
        aria-expanded={open}
        onClick={() => {
          setArticleId(null);
          setOpen((o) => !o);
        }}
      >
        <HelpIcon />
      </button>
      {/* On the page itself, over everything (the phone's top bar would
          otherwise hold it under the post's own header); drawn only once
          opened, so never on the server. */}
      {open &&
        createPortal(
          <aside className="helppanel linkhelp is-open" aria-label="Help">
            <div className="help-h">
              {article && (
                <button type="button" className="help-ib" aria-label="Back" onClick={() => setArticleId(null)}>
                  <svg viewBox="0 0 24 24">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG */}
              <img className="help-mark" src={BRAND.logomark} alt="" aria-hidden="true" />
              <b>Help</b>
              <button type="button" className="help-ib" aria-label="Close Help" onClick={() => setOpen(false)}>
                <svg viewBox="0 0 24 24">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="help-b">
              {article ? (
                <article className="help-article">
                  <h2 className="help-title">{article.title}</h2>
                  <Blocks blocks={article.blocks} />
                </article>
              ) : (
                <>
                  <p className="help-k">Reviewing With This Link</p>
                  <div className="help-list">
                    {LINK_HELP.map((a) => (
                      <button key={a.id} type="button" className="help-row" onClick={() => setArticleId(a.id)}>
                        <b>{a.title}</b>
                        <span>{a.summary}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </aside>,
          document.body,
        )}
    </>
  );
}

function Blocks({ blocks }: { blocks: LinkHelpBlock[] }) {
  return (
    <>
      {blocks.map((b, i) =>
        b.kind === "p" ? (
          <p key={i}>{b.text}</p>
        ) : b.kind === "steps" ? (
          <ol key={i}>
            {b.items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        ) : (
          <ul key={i}>
            {b.items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        ),
      )}
    </>
  );
}
