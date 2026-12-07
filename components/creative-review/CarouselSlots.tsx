"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useArtworkUrl } from "@/hooks/use-asset-signed-url";
import { versionSlides, type CreativeVersionRow, type VersionAsset } from "@/hooks/use-creative-versions";
import type { SlideSource } from "@/hooks/use-upload-creative-version";
import { validateUploadFile, ACCEPTED_FILE_EXTENSIONS } from "@/lib/upload-validation";
import { MAX_UPLOAD_MB } from "@/lib/upload-limits";
import { isPdf, pdfPageImages } from "@/lib/pdf-pages";

// A post's artwork in the Edit window: one slot per slide, and one slot
// for a post that isn't a carousel (direct instruction: the same layout
// for one image or many, up to three across). Decided directly: a version
// is the whole set, so the slots start as the latest version's slides and
// Save Version saves all of them as the next version — a replaced slide
// is uploaded, the rest are carried over as they are. Files dropped
// together fill the empty slots in order; a slot dragged onto another
// swaps the two. Text on Image is its own section after the artwork
// (direct instruction), not under each slot.

type Slot = { kind: "asset"; asset: VersionAsset } | { kind: "file"; file: File; url: string } | null;

function slotsFrom(version: CreativeVersionRow | null, count: number): Slot[] {
  const byPosition = new Map(versionSlides(version).map((s) => [s.position, s.asset]));
  return Array.from({ length: count }, (_, i) => {
    const asset = byPosition.get(i + 1);
    return asset ? { kind: "asset", asset } : null;
  });
}

function sameSlot(a: Slot, b: Slot) {
  if (!a || !b) return a === b;
  return a.kind === "asset" && b.kind === "asset" && a.asset.id === b.asset.id;
}

export function CarouselSlots({
  slideCount,
  latest,
  readOnlyVersion,
  aspectRatio,
  nextVersionNo,
  saving,
  savingLabel = "Saving…",
  saveNote,
  onSave,
  onPendingChange,
  onError,
  noun = "Slide",
  maxSlides,
  onSlideCount,
  videoPoster,
}: {
  slideCount: number;
  // A single video's thumbnail, drawn in place of its first frame on the
  // version looked at (direct instruction, 7 Dec 2026).
  videoPoster?: VersionAsset | null;
  // A carousel takes a PDF, a page a slide (direct instruction): the most
  // pages it takes, and the slide count set to the pages when they differ.
  maxSlides?: number;
  onSlideCount?: (count: number) => void;
  // What each piece is called: a carousel's slides, or a story's stories.
  noun?: "Slide" | "Story";
  // The version new work builds on (null before any artwork).
  latest: CreativeVersionRow | null;
  // An older version being looked at: shown, not editable.
  readOnlyVersion?: CreativeVersionRow | null;
  aspectRatio: string;
  nextVersionNo: number;
  saving: boolean;
  savingLabel?: string;
  saveNote: string | null;
  onSave: (slides: SlideSource[]) => void;
  onPendingChange: (pending: boolean) => void;
  onError: (message: string | null) => void;
}) {
  const single = slideCount === 1;
  const one = noun.toLowerCase();
  const many = noun === "Story" ? "stories" : "slides";
  const baseline = useMemo(() => slotsFrom(latest, slideCount), [latest, slideCount]);
  const [slots, setSlots] = useState<Slot[]>(baseline);
  const inputRef = useRef<HTMLInputElement>(null);
  // Its own picker, for Upload PDF under the slides.
  const pdfRef = useRef<HTMLInputElement>(null);
  const fillFrom = useRef(0);
  const dragFrom = useRef<number | null>(null);

  // A new latest version (just saved, or one deleted) starts the slots over.
  const latestId = latest?.id ?? null;
  const [slotsFor, setSlotsFor] = useState(latestId);
  if (slotsFor !== latestId) {
    setSlotsFor(latestId);
    setSlots(baseline);
  }
  // The slide count can change while the window is open (Brief tab).
  const shown = Array.from({ length: slideCount }, (_, i) => slots[i] ?? null);

  const pending = shown.some((s, i) => !sameSlot(s, baseline[i] ?? null));
  useEffect(() => onPendingChange(pending), [pending, onPendingChange]);

  // Object URLs for picked files are released when they're replaced or the
  // slots unmount.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const live = urls.current;
    return () => live.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  // A carousel's slides from a PDF: every page, in order, from the first
  // slide, the slide count following the pages. More pages than the post
  // takes, or a PDF among other files, is refused and said why.
  const takesPdf = noun === "Slide" && !single && !!maxSlides && !!onSlideCount;
  const [readingPdf, setReadingPdf] = useState(false);
  async function placePdf(file: File) {
    onError(null);
    setReadingPdf(true);
    try {
      const result = await pdfPageImages(file, maxSlides!);
      if (!result.ok) {
        onError(`This PDF has ${result.pages} pages, and this carousel takes up to ${maxSlides} slides. Nothing was added.`);
        return;
      }
      // Each page held to the same limits as any image dropped in.
      for (const [n, f] of result.files.entries()) {
        const v = validateUploadFile(f);
        if (!v.ok) {
          onError(`Page ${n + 1}: ${v.message} Nothing was added.`);
          return;
        }
      }
      if (result.files.length < 2) {
        onError("This PDF has one page, and a carousel needs 2 slides or more. Nothing was added.");
        return;
      }
      const next: Slot[] = result.files.map((f) => {
        const url = URL.createObjectURL(f);
        urls.current.add(url);
        return { kind: "file", file: f, url };
      });
      if (result.files.length !== slideCount) onSlideCount!(result.files.length);
      setSlots(next);
    } catch {
      onError("This PDF couldn't be read. Check it opens, then try again, or upload its pages as images.");
    } finally {
      setReadingPdf(false);
    }
  }

  function place(files: File[], start: number) {
    if (takesPdf && files.some(isPdf)) {
      if (files.length > 1) {
        onError("Drop the PDF on its own. Each of its pages becomes a slide.");
        return;
      }
      void placePdf(files[0]);
      return;
    }
    for (const file of files) {
      const v = validateUploadFile(file);
      if (!v.ok) {
        onError(v.message);
        return;
      }
    }
    const next = [...shown];
    // The first file goes where it was dropped or picked; the rest fill the
    // empty slots after it, then any empty ones before it. A file with
    // nowhere to go is never dropped silently.
    const targets = [
      start,
      ...next.map((_, i) => i).filter((i) => i > start && !next[i]),
      ...next.map((_, i) => i).filter((i) => i < start && !next[i]),
    ];
    const placed = Math.min(files.length, targets.length);
    files.slice(0, placed).forEach((file, k) => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      next[targets[k]] = { kind: "file", file, url };
    });
    const left = files.length - placed;
    onError(
      left > 0
        ? noun === "Story"
          ? `This post has ${slideCount === 1 ? "one story" : `${slideCount} stories`}, so ${left} file${left === 1 ? " wasn't" : "s weren't"} added. Raise the number of stories on the Brief tab to add more.`
          : single
            ? `This post has one image, so ${left} file${left === 1 ? " wasn't" : "s weren't"} added. Choose a carousel format on the Brief tab for more.`
            : `This carousel has ${slideCount} slides, so ${left} file${left === 1 ? " wasn't" : "s weren't"} added. Raise the slide count on the Brief tab to add more.`
        : null,
    );
    setSlots(next);
  }

  function swap(a: number, b: number) {
    if (a === b) return;
    const next = [...shown];
    [next[a], next[b]] = [next[b], next[a]];
    setSlots(next);
  }

  if (readOnlyVersion) {
    const view = slotsFrom(readOnlyVersion, Math.max(slideCount, versionSlides(readOnlyVersion).length));
    return (
      <div className="cslots" aria-label="Slides">
        {view.map((s, i) => (
          <div className="cslot-cell" key={i}>
            <div className="cslot" style={{ aspectRatio }}>
              <SlotImage slot={s} poster={single ? videoPoster : null} />
              {!single && <span className="cslot-n">{i + 1}</span>}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_FILE_EXTENSIONS}
        aria-label="Slide files"
        style={{ display: "none" }}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) place(files, fillFrom.current);
          e.target.value = "";
        }}
      />
      <p className="sub" style={{ marginBottom: 8 }}>
        {single
          ? `Drop an image or video on the slot, or click it to browse. JPG, PNG, WebP, GIF up to ${MAX_UPLOAD_MB}MB; MP4 and MOV are compressed to 720p. Then press Save to add it as a new version.`
          : `Drop several images to fill the ${many} in order, or add them one at a time. Drag a ${one} onto another to swap them.`}
      </p>
      <div
        className="cslots"
        aria-label="Slides"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          const files = Array.from(e.dataTransfer.files ?? []);
          if (files.length && dragFrom.current === null) {
            e.preventDefault();
            place(files, shown.findIndex((s) => !s) === -1 ? 0 : shown.findIndex((s) => !s));
          }
        }}
      >
        {shown.map((s, i) => (
          <div className="cslot-cell" key={i}>
          <div
            className={`cslot${s ? " filled" : ""}`}
            style={{ aspectRatio }}
            draggable={!!s}
            onDragStart={() => (dragFrom.current = i)}
            onDragEnd={() => (dragFrom.current = null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (dragFrom.current !== null) {
                swap(dragFrom.current, i);
                dragFrom.current = null;
              } else {
                const files = Array.from(e.dataTransfer.files ?? []);
                if (files.length) place(files, i);
              }
            }}
          >
            {s ? (
              <SlotImage slot={s} />
            ) : (
              <button
                type="button"
                className="cslot-add"
                aria-label={single ? "Add the artwork" : `Add ${one} ${i + 1}`}
                onClick={() => {
                  fillFrom.current = i;
                  inputRef.current?.click();
                }}
              >
                +
              </button>
            )}
            {!single && <span className="cslot-n">{i + 1}</span>}
            {s && (
              <div className="cslot-acts">
                <button
                  type="button"
                  aria-label={single ? "Replace the artwork" : `Replace ${one} ${i + 1}`}
                  onClick={() => {
                    fillFrom.current = i;
                    inputRef.current?.click();
                  }}
                >
                  Replace
                </button>
                <button
                  type="button"
                  aria-label={single ? "Remove the artwork" : `Remove ${one} ${i + 1}`}
                  onClick={() => {
                    const next = [...shown];
                    next[i] = null;
                    setSlots(next);
                  }}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          </div>
        ))}
      </div>
      {/* The other way in (direct instruction: images first, then this
          under them): a PDF, a page a slide. */}
      {takesPdf && (
        <div className="cslots-pdf">
          <input
            ref={pdfRef}
            type="file"
            accept=".pdf,application/pdf"
            aria-label="Slides PDF"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void placePdf(f);
              e.target.value = "";
            }}
          />
          <div>
            <b>Or upload a PDF</b>
            <p className="sub">
              {readingPdf
                ? "Turning its pages into slides…"
                : `Each page becomes a slide, in order, and the number of slides changes to match. Up to ${maxSlides} pages.`}
            </p>
          </div>
          <button type="button" className="btn sm" disabled={readingPdf || saving} onClick={() => pdfRef.current?.click()}>
            Upload PDF
          </button>
        </div>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 18 }}>
        <button
          type="button"
          className="btn sm primary"
          disabled={!pending || saving}
          onClick={() => onSave(shown.map((s) => (!s ? null : s.kind === "file" ? { file: s.file } : { assetId: s.asset.id })))}
        >
          {saving ? savingLabel : `Save Creative V${nextVersionNo}`}
        </button>
        {pending && (
          <button type="button" className="btn sm" disabled={saving} onClick={() => setSlots(baseline)}>
            Discard Changes
          </button>
        )}
        {!pending && saveNote && <span className="bsaved">{saveNote}</span>}
      </div>
      {/* Reported directly: people dropped a file in and left, thinking it
          was added. It's only a version once saved. */}
      {pending && !saving && (
        <p className="note warn cslots-unsaved" role="status">
          Not added yet. Press Save Creative V{nextVersionNo} to add it as version {nextVersionNo}.
        </p>
      )}
    </>
  );
}

// A saved video with a thumbnail (`poster`) shows the thumbnail: its first
// frame often draws blank (reported directly, 7 Dec 2026).
function SlotImage({ slot, poster }: { slot: Slot; poster?: VersionAsset | null }) {
  const isSavedVideo = slot?.kind === "asset" && slot.asset.mime_type.startsWith("video/");
  const showPoster = isSavedVideo && !!poster;
  const storageKey = slot?.kind === "asset" ? (showPoster ? poster!.storage_key : slot.asset.storage_key) : undefined;
  const { data: signed } = useArtworkUrl(storageKey);
  if (!slot) return <span className="cslot-empty">Empty</span>;
  const mime = slot.kind === "asset" ? slot.asset.mime_type : slot.file.type;
  const src = slot.kind === "file" ? slot.url : signed;
  const name = slot.kind === "asset" ? slot.asset.filename : slot.file.name;
  if (!src) return <span className="cslot-empty">{name}</span>;
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
  if (showPoster) return <img src={src} alt={`${name}, its thumbnail`} />;
  // Its first frame in the slot (#t: phones don't draw one otherwise; a
  // just-picked file's blob: address takes it too).
  if (mime.startsWith("video/")) return <video src={`${src}#t=0.1`} muted playsInline preload="metadata" />;
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL or a local preview
  return <img src={src} alt={name} />;
}

// A saved file as a thumbnail (a version's card): an image, or a video's
// first frame, or its thumbnail where it has one.
export function AssetThumb({ asset, poster }: { asset: VersionAsset | null; poster?: VersionAsset | null }) {
  return <SlotImage slot={asset ? { kind: "asset", asset } : null} poster={poster} />;
}
