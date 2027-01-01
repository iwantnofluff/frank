import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postcss from "postcss";
import { appearanceScript, asAppearance } from "./appearance.ts";
import { BUILT_IN_PRESETS, contrast, darkRail, presetTheme, readableOnDark, themeCss } from "./theme.ts";
import { darkMode, darkValue } from "../scripts/css/dark-mode.mjs";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("light unless someone chose otherwise", () => {
  assert.equal(asAppearance(null), "light");
  assert.equal(asAppearance("sepia"), "light");
  assert.equal(asAppearance("system"), "system");
  assert.equal(appearanceScript("light"), "");
  assert.match(appearanceScript("system"), /matchMedia/);
});

// Nothing looks different unless someone switches: with the rules for dark
// taken back out, what's built is what's written. And every one of them is
// for a screen in Dark.
test("Light is exactly as written", () => {
  const written = postcss.parse(css);
  const before = new Set<string>();
  written.walkRules((r) => void before.add(r.selector));
  const root = postcss.parse(postcss([darkMode()]).process(css, { from: undefined }).css);
  let added = 0;
  root.walkRules((rule) => {
    if (before.has(rule.selector)) return;
    added++;
    const at = rule.parent as postcss.AtRule;
    assert.equal(at.params, "screen");
    for (const s of rule.selectors) assert.ok(s.startsWith(':where([data-theme="dark"]) '), s);
    at.remove();
  });
  assert.ok(added > 100);
  const plain = (s: string) => s.replace(/\s+/g, "");
  assert.equal(plain(root.toString()), plain(written.toString()));
});

test("colours written in a rule turn dark, a strong one stays", () => {
  assert.equal(darkValue("background", "#fff"), "var(--surface)");
  assert.equal(darkValue("background", "var(--action)"), "var(--action-fill)");
  assert.equal(darkValue("background", "#ff8a00"), "#ff8a00");
  assert.equal(darkValue("color", "#14161a"), "var(--ink)");
  assert.equal(darkValue("width", "20px"), "20px");
});

test("a workspace's colours read on a dark card, and its menu bar is dark", () => {
  for (const preset of Object.values(BUILT_IN_PRESETS)) {
    const theme = presetTheme(preset);
    for (const k of ["action", "amber", "green", "rose", "private"] as const) assert.ok(contrast(readableOnDark(theme[k]), "#1F2731") >= 4.5, theme[k]);
    assert.ok(contrast(darkRail(theme.rail), "#FFFFFF") >= 7, theme.rail);
  }
  assert.ok(contrast(readableOnDark("#000000"), "#1F2731") >= 4.5);
  const dark = themeCss(presetTheme({})).split("@media screen")[1];
  assert.match(dark, /--action-fill:#007BFF/);
  assert.doesNotMatch(dark, /--(canvas|surface|ink):/);
});
