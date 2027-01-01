// Gives globals.css its dark colours as it's built (phase261). Most of
// Frank's colours are the shared ones (--surface, --ink and so on), which
// globals.css sets again for dark. This step finds the ones written
// directly into a rule, a white background say, and puts a dark version of
// that rule straight after it. New rules need nothing special.
//
// Each dark version is for [data-theme="dark"] on a screen only, adds no
// weight to its rule (:where), and never reaches what stays light: a drawn
// post, and anything printed. Where the result isn't right, a rule written
// by hand at the end of globals.css, naming [data-theme="dark"], wins.

export const STAYS_LIGHT = ".phoneframe, .phonepop, .artmini, .rp-cover";
const DARK = ':where([data-theme="dark"])';
const SKIP = /data-theme|lightrail|phoneframe|phonepop|artmini|rp-cover|\.fdoor|\.pf-/;
const LITERAL = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b/gi;
// Dark blocks on a light page (a table's heading, a tooltip) sit above a
// dark one instead.
const RAISED = "#323d4b";

function parse(text) {
  const s = text.toLowerCase();
  if (s === "white") return [255, 255, 255, 1];
  if (s === "black") return [0, 0, 0, 1];
  if (s[0] === "#") {
    let h = s.slice(1);
    if (h.length < 5) h = [...h].map((c) => c + c).join("");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1);
  }
  const n = s.match(/[\d.]+/g).map(Number);
  return [n[0], n[1], n[2], n[3] ?? 1];
}
function hsl([r, g, b]) {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const most = Math.max(x, y, z);
  const least = Math.min(x, y, z);
  const l = (most + least) / 2;
  const d = most - least;
  if (!d) return [215, 0.14, l];
  const h = most === x ? ((y - z) / d) % 6 : most === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [Math.round((h * 60 + 360) % 360), d / (1 - Math.abs(2 * l - 1)), l];
}

// What's behind: white is a card, a pale tint a deep one, a faint shade of
// black a faint shade of white. Real black (a video) stays.
function behind(text) {
  const c = parse(text);
  const [h, s, l] = hsl(c);
  if (c[3] < 0.5) return c[3] < 0.15 && l < 0.2 ? `rgba(255, 255, 255, ${(c[3] * 0.9).toFixed(3)})` : text;
  if (c[3] < 1) return text;
  if (l > 0.99) return "var(--surface)";
  if (l > 0.8) return `hsl(${h} ${Math.round(Math.min(s, 0.35) * 100)}% ${Math.round(18 + (1 - l) * 40)}%)`;
  return l > 0 && l < 0.25 && s < 0.35 ? RAISED : text;
}
// Words and icons: dark ones light, strong colours lifted to read.
function words(text) {
  const c = parse(text);
  const [h, s, l] = hsl(c);
  if (c[3] < 0.5) return text;
  if (l < 0.5 && s < 0.35) return l < 0.2 ? "var(--ink)" : "var(--muted)";
  return l < 0.5 ? `hsl(${h} ${Math.round(Math.min(s, 0.8) * 100)}% 68%)` : text;
}
function edge(text) {
  const c = parse(text);
  const l = hsl(c)[2];
  if (c[3] < 0.5) return l < 0.2 ? `rgba(255, 255, 255, ${c[3]})` : text;
  return l > 0.75 && l < 0.995 ? "var(--line-2)" : text;
}

export function darkValue(prop, value) {
  if (/^background(-color|-image)?$/.test(prop)) {
    // A drawn icon's own colour, then the rest round it.
    return value
      .split(/(url\("[^"]*"\))/)
      .map((part) =>
        part.startsWith("url(")
          ? part.replace(/%2314161a/gi, "%23e8ecf1")
          : part
              .replace(LITERAL, behind)
              .replace(/var\(--ink\)/g, RAISED)
              .replace(/var\(--(action|amber|green|rose|private)\)/g, "var(--$1-fill)"),
      )
      .join("");
  }
  if (/^--.*(bg|hover)$/.test(prop)) return /gradient|color-mix/.test(value) ? value : value.replace(LITERAL, behind);
  if (/^(color|fill|stroke)$/.test(prop)) return value.replace(LITERAL, words).replace(/var\(--surface\)/g, "#fff");
  if (/^border/.test(prop) && !/radius|image/.test(prop)) return value.replace(LITERAL, edge);
  if (prop === "box-shadow")
    return value.replace(/rgba\((?:20, 22, 26|0, 0, 0), ([\d.]+)\)/g, (_, a) => `rgba(0, 0, 0, ${Math.min(0.7, a * 2.6).toFixed(2)})`);
  return value;
}

function scope(selector) {
  const at = selector.search(/::?(before|after|placeholder|-webkit-[\w-]+|-moz-[\w-]+|selection|backdrop|marker|first-letter)\b/);
  const body = at < 0 ? selector : selector.slice(0, at);
  const rest = at < 0 ? "" : selector.slice(at);
  // A bare ::before after a space, which needs something to hang on.
  const on = body === "" || /[\s>+~]$/.test(body) ? `${body}*` : body;
  return `${DARK} ${on}:where(:not(:is(${STAYS_LIGHT}), :is(${STAYS_LIGHT}) *))${rest}`;
}

export function darkMode() {
  return {
    postcssPlugin: "frank-dark-mode",
    Once(root, { AtRule }) {
      const rules = [];
      root.walkRules((rule) => rules.push(rule));
      for (const rule of rules) {
        let skip = false;
        for (let p = rule.parent; p; p = p.parent) if (p.type === "atrule" && (/keyframes|font-face/.test(p.name) || /print/.test(p.params))) skip = true;
        if (skip) continue;
        const selectors = rule.selectors.filter((s) => !SKIP.test(s) && !/^(:root|html)\b/.test(s));
        if (!selectors.length) continue;
        const dark = rule.clone({ selectors: selectors.map(scope) });
        dark.removeAll();
        rule.each((decl) => {
          if (decl.type !== "decl") return;
          const value = darkValue(decl.prop, decl.value);
          if (value !== decl.value) dark.append(decl.clone({ value }));
        });
        if (!dark.nodes.length) continue;
        const screen = new AtRule({ name: "media", params: "screen" });
        screen.append(dark);
        rule.after(screen);
      }
    },
  };
}
darkMode.postcss = true;
export default darkMode;
