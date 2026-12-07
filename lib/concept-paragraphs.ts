// A concept's visual concept as paragraphs (direct instruction, 7 Dec 2026:
// a carousel's slides ran on as one block). Written with line breaks, those
// are its paragraphs; otherwise each "Slide 3." (or Frame, Story, Scene)
// starts one, after the overall direction, when there are at least two.
// Pure, so it's tested on its own.
const MARKER = /(?=\b(?:Slide|Frame|Story|Scene)\s+\d+\s*[.:)–—-]\s)/;

export function visualParagraphs(text: string | null | undefined): string[] {
  const t = (text ?? "").trim();
  if (!t) return [];
  if (/\n/.test(t)) return t.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const parts = t.split(MARKER).map((p) => p.trim()).filter(Boolean);
  const slides = parts.filter((p) => /^(?:Slide|Frame|Story|Scene)\s+\d+/.test(p)).length;
  return slides >= 2 ? parts : [t];
}
