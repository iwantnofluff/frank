// Makes the large display copy (lib/artwork-preview.ts, `${key}.large`, at
// most 2880 wide) for artwork uploaded before uploads made one (decided
// directly, 20 Dec 2026). Only images of posts shown larger than a phone (a
// web page's or an email's desktop window, an iPad), and only where the
// image is wider than the 1080px copy already there. A JPEG stays JPEG;
// anything else WebP, or JPEG on white where WebP can't be that tall.
// Copies that exist are left alone, so it's safe to run again.
//
// Run: node --experimental-strip-types scripts/backfill-large-copies.mjs [--live] [--dry]
import fs from "node:fs";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { postTemplate } from "../lib/post-templates.ts";
import { LARGE_WIDTH, largeKey, PREVIEW_WIDTH } from "../lib/artwork-preview.ts";

const live = process.argv.includes("--live");
const dry = process.argv.includes("--dry");
const env = Object.fromEntries(
  fs
    .readFileSync(live ? ".env.live-backup" : ".env.local", "utf8")
    .split("\n")
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const s = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const WEBP_MOST = 16383;

async function all(query) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

const large = (f) => !!f && postTemplate(f).device !== "phone";
const creatives = await all((a, b) =>
  s.from("creatives").select("id, format, formats, projects(delivery)").range(a, b),
);
const wanted = new Set(
  creatives
    .filter((c) => {
      const formats = c.formats?.length ? c.formats : c.format ? [c.format] : [];
      return formats.some(large) || (formats.length === 0 && c.projects?.delivery === "continuous");
    })
    .map((c) => c.id),
);
console.log(`${wanted.size} posts shown larger than a phone`);

// Their versions' images: the single image and every slide.
const ids = [...wanted];
const keys = new Map();
for (let i = 0; i < ids.length; i += 200) {
  const chunk = ids.slice(i, i + 200);
  const versions = await all((a, b) =>
    s.from("creative_versions").select("id, asset:assets(storage_key, mime_type, width, original_removed_at)").in("creative_id", chunk).range(a, b),
  );
  for (const v of versions) if (v.asset) keys.set(v.asset.storage_key, v.asset);
  const vids = versions.map((v) => v.id);
  for (let j = 0; j < vids.length; j += 200) {
    const slides = await all((a, b) =>
      s.from("creative_version_slides").select("asset:assets(storage_key, mime_type, width, original_removed_at)").in("creative_version_id", vids.slice(j, j + 200)).range(a, b),
    );
    for (const sl of slides) if (sl.asset) keys.set(sl.asset.storage_key, sl.asset);
  }
}
const images = [...keys.values()].filter(
  (a) => a.mime_type?.startsWith("image/") && !["image/gif", "image/svg+xml"].includes(a.mime_type) && !a.original_removed_at && (a.width ?? Infinity) > PREVIEW_WIDTH,
);
console.log(`${images.length} images wider than ${PREVIEW_WIDTH}px to check`);

let made = 0, had = 0, failed = 0, before = 0, after = 0;
for (const a of images) {
  const folder = a.storage_key.slice(0, a.storage_key.lastIndexOf("/"));
  const name = largeKey(a.storage_key).slice(folder.length + 1);
  const { data: there } = await s.storage.from("assets").list(folder, { search: name });
  if (there?.some((f) => f.name === name)) {
    had++;
    continue;
  }
  try {
    const { data, error } = await s.storage.from("assets").download(a.storage_key);
    if (error) throw error;
    const buf = Buffer.from(await data.arrayBuffer());
    const meta = await sharp(buf, { limitInputPixels: false }).metadata();
    if (!meta.width || meta.width <= PREVIEW_WIDTH) continue;
    const width = Math.min(LARGE_WIDTH, meta.width);
    const height = Math.round((meta.height * width) / meta.width);
    const img = sharp(buf, { limitInputPixels: false }).resize({ width });
    const jpeg = a.mime_type === "image/jpeg" || height > WEBP_MOST;
    const out = jpeg
      ? await img.flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer()
      : await img.webp({ quality: 88 }).toBuffer();
    if (out.length >= buf.length) continue;
    before += buf.length;
    after += out.length;
    if (!dry) {
      const { error: upErr } = await s.storage
        .from("assets")
        .upload(largeKey(a.storage_key), out, { contentType: jpeg ? "image/jpeg" : "image/webp", upsert: false });
      if (upErr) throw upErr;
    }
    made++;
    console.log(`  ${dry ? "would make" : "made"} ${width}×${height} ${(buf.length / 1e6).toFixed(1)}MB → ${(out.length / 1e6).toFixed(1)}MB  ${a.storage_key}`);
  } catch (e) {
    failed++;
    console.log(`  failed ${a.storage_key}: ${e.message}`);
  }
}
console.log(
  `${live ? "LIVE" : "STAGING"}${dry ? " (dry run)" : ""}: ${made} made, ${had} already had one, ${failed} failed; ${(before / 1e6).toFixed(1)}MB of originals → ${(after / 1e6).toFixed(1)}MB of copies`,
);
