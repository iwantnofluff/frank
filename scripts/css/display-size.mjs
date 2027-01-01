// Makes every size in globals.css follow the person's display size
// (phase260, lib/display-size.ts), as the stylesheet is built: globals.css
// is written in plain px, and 13.2px goes out as calc(13.2px * var(--ts)).
// --ts is 1 unless they've chosen a larger size, so Compact is exactly what
// the file says. New rules need nothing special.
//
// Left alone: borders, corners, shadows, letter spacing and hairlines
// (1px), animations, and the phone layout (--ts is only raised in a window
// with room for it). Drawn posts stay their own size by setting --ts back to 1 on
// themselves, in globals.css.
//
// A rule for narrower windows (over 900px) also applies that much sooner
// when everything is larger, as the same content then needs more room.

const LEAVE = /^(--|border|outline|box-shadow|text-shadow|filter|letter-spacing|mask|-webkit-mask|animation|transition|zoom|content)/;
const PX = /(?<![\w.#-])(-?\d*\.?\d+)px\b/g;
// The spacing tokens, where they're used rather than where they're set, so
// a drawn post's own --ts counts.
const TOKEN = /var\(--d-(?!line)[a-z-]+\)/g;

export function scaleValue(value) {
  if (/url\(/.test(value)) return value;
  return value
    .replace(PX, (whole, n) => (Math.abs(Number(n)) <= 1 ? whole : `calc(${whole} * var(--ts))`))
    .replace(TOKEN, (whole) => `calc(${whole} * var(--ts))`);
}

export function displaySize(sizes) {
  return {
    postcssPlugin: "frank-display-size",
    Once(root) {
      root.walkAtRules("media", (at) => {
        const width = at.params.match(/^\(max-width: (\d+)px\)$/);
        if (!width || Number(width[1]) <= 900) return;
        let after = at;
        for (const [name, scale] of Object.entries(sizes)) {
          const copy = at.clone({ params: `(min-width: 900px) and (max-width: ${Math.round(Number(width[1]) * scale)}px)` });
          copy.walkRules((rule) => {
            // :where adds no weight, so the copy overrides just what the original does.
            rule.selectors = rule.selectors.map((s) =>
              // Both are on the page itself, so a dark rule (dark-mode.mjs) takes the two together.
              s.startsWith(':where([data-theme="dark"]) ')
                ? s.replace('[data-theme="dark"]', `[data-theme="dark"][data-size="${name}"]`)
                : `:where([data-size="${name}"]) ${s}`,
            );
          });
          after.after(copy);
          after = copy;
        }
      });
      root.walkDecls((decl) => {
        if (LEAVE.test(decl.prop)) return;
        for (let p = decl.parent; p; p = p.parent) if (p.type === "atrule" && /keyframes|font-face/.test(p.name)) return;
        const next = scaleValue(decl.value);
        if (next !== decl.value) decl.value = next;
      });
    },
  };
}
displaySize.postcss = true;
export default displaySize;
