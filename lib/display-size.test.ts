import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asDisplaySize, roomFor, scaleAt } from "./display-size.ts";
import { displaySize, scaleValue } from "../scripts/css/display-size.mjs";
import { LARGER_SIZES } from "./display-sizes.mjs";
import postcss from "postcss";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("a larger size only where there's room for it", () => {
  assert.equal(scaleAt("comfortable", 1440), 1.14);
  assert.equal(scaleAt("comfortable", 1049), 1.14);
  assert.equal(scaleAt("comfortable", 1024), 1.07);
  assert.equal(scaleAt("comfortable", 984), 1);
  assert.equal(scaleAt("standard", 1440), 1.07);
  assert.equal(scaleAt("standard", 984), 1);
  assert.equal(scaleAt("compact", 1920), 1);
  assert.equal(asDisplaySize("huge"), "compact");
});

test("the stylesheet's widths are the code's", () => {
  assert.ok(css.includes(`screen and (min-width: ${roomFor("standard")}px)`));
  assert.ok(css.includes(`screen and (min-width: ${roomFor("comfortable")}px)`));
});

test("sizes follow, hairlines don't", () => {
  assert.equal(scaleValue("-4px 1px 0 13.2px"), "calc(-4px * var(--ts)) 1px 0 calc(13.2px * var(--ts))");
  assert.equal(scaleValue("calc(100vh - 72px)"), "calc(100vh - calc(72px * var(--ts)))");
  assert.equal(scaleValue("var(--d-cell-y)"), "calc(var(--d-cell-y) * var(--ts))");
  assert.equal(scaleValue("url(a-20px.png)"), "url(a-20px.png)");
});

// Nothing looks different unless someone switches: with the scale taken
// back out, what's built is what's written.
test("Compact is exactly as written", () => {
  const built = postcss([displaySize(LARGER_SIZES)]).process(css, { from: undefined }).css;
  const root = postcss.parse(built.replace(/calc\((-?[\d.]+px|var\(--d-[a-z-]+\)) \* var\(--ts\)\)/g, "$1"));
  root.walkAtRules("media", (at) => {
    if (at.params.startsWith("(min-width: 900px) and (max-width")) at.remove();
  });
  const plain = (s: string) => s.replace(/\s+/g, "");
  assert.equal(plain(root.toString()), plain(postcss.parse(css).toString()));
});
