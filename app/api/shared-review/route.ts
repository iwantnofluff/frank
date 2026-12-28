import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createAnonServerClient } from "@/lib/supabase/anon-server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { viaText } from "@/lib/comment-for-client";
import { brandingAllowed } from "@/lib/plans";
import { largeKey, previewKey, thumbKey } from "@/lib/artwork-preview";
import { postTemplate } from "@/lib/post-templates";
import { awaitingRework, latestByCreative, REWORK_VERSION_TABLES } from "@/lib/awaiting-rework";

interface RpcCreative {
  id: string;
  name: string;
  format: string;
  formats?: string[];
  stage: number;
  exception: "changes_requested" | "rejected" | null;
  position: number;
  scheduled_at: string | null;
  destination: string | null;
  approved_at: string | null;
  asset: {
    version_no: number;
    storage_key: string;
    mime_type: string;
    filename: string;
  } | null;
  copy: { version_no: number; fields: Record<string, string> } | null;
  comments: { id: string; author_name: string; body: string; created_at: string }[];
}

// The public review page never talks to Supabase directly for its initial
// fetch — it calls this route instead. The reason is entirely about the
// asset: get_shared_review() (SECURITY DEFINER, runs in Postgres) can read
// creative_versions/assets fine, but signing a Storage URL isn't a SQL
// operation — it's the Storage API, which enforces its own RLS on
// storage.objects. A public visitor has no session at all, so nothing
// grants them read there, and nothing should: granting anon broad storage
// read would let anyone enumerate any agency's files by guessing paths.
// The service role key, used only here and only after the token (and
// passcode, if any) has already been validated by the RPC, is what signs
// the URL instead.
// The thumbs on the comments a link shows (phase223), by comment, oldest
// first: who (a guest by the contact name they picked, someone signed in by
// their name), which, and whether a guest gave it, so the page can tell a
// guest's own. Read only for comment ids the link's function returned.
type LinkReaction = { name: string; kind: "up" | "down"; guest: boolean };
async function loadReactions(serviceRole: ReturnType<typeof createServiceRoleClient>, commentIds: string[]): Promise<Map<string, LinkReaction[]>> {
  const out = new Map<string, LinkReaction[]>();
  if (!commentIds.length) return out;
  const { data: rows } = await serviceRole
    .from("comment_reactions")
    .select("comment_id, user_id, guest_name, kind, created_at")
    .in("comment_id", commentIds)
    .order("created_at", { ascending: true });
  if (!rows?.length) return out;
  const userIds = [...new Set(rows.map((r) => r.user_id as string | null).filter((id): id is string => !!id))];
  const { data: users } = userIds.length ? await serviceRole.from("users").select("id, name").in("id", userIds) : { data: [] };
  const names = new Map((users ?? []).map((u) => [u.id as string, (u.name as string) || "Someone"]));
  for (const r of rows) {
    const list = out.get(r.comment_id as string) ?? [];
    list.push({
      name: r.user_id ? (names.get(r.user_id as string) ?? "Someone") : ((r.guest_name as string) ?? "Someone"),
      kind: r.kind as "up" | "down",
      guest: !r.user_id,
    });
    out.set(r.comment_id as string, list);
  }
  return out;
}

export async function POST(request: Request) {
  // pulse: just a fingerprint of what a visitor would see change (comments,
  // stages, versions), for the page to check every few seconds (direct
  // instruction: comments made elsewhere appear without a refresh). Nothing
  // is signed for it, so checking costs little.
  let body: { token?: string; passcode?: string | null; pulse?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ status: "not_found" }, { status: 400 });
  }

  const { token, passcode } = body;
  if (!token) {
    return NextResponse.json({ status: "not_found" }, { status: 400 });
  }

  const anon = createAnonServerClient();
  let serviceRole: ReturnType<typeof createServiceRoleClient> | null = null;
  try {
    serviceRole = createServiceRoleClient();
  } catch {
    // Key not configured — degrade to "no preview" rather than a hard
    // failure of the whole page. Every prior phase has treated a missing
    // asset pipeline this way rather than erroring the page out.
  }
  // The review itself (the token and passcode checked by the function),
  // and the link's agency (paused? which plan?) and its project's client
  // logo, read once for everything below — at the same time (speed pass,
  // 2 Nov 2026: this runs for every visit and every 8-second check). The
  // link's row is only used once the function has accepted the token.
  // Reported directly: the link took 5–6s to load, mostly lookups waiting
  // on one another; they now run together where they can, and every
  // address is signed in one request.
  const [{ data, error }, linkRow] = await Promise.all([
    anon.rpc("get_shared_review", { p_token: token, p_passcode: passcode ?? null }),
    serviceRole
      ? serviceRole
          .from("shared_links")
          .select("agency_id, scope, creative_id, picked_creatives, agencies(name, suspended_at, plan), projects(client_id, clients(name, logo_asset_id))")
          .eq("token", token)
          .maybeSingle()
          .then(({ data: row }) => row as unknown as LinkRow | null, () => null)
      : Promise.resolve(null),
  ]);

  if (error) {
    return NextResponse.json({ status: "not_found" }, { status: 500 });
  }

  if (data.status !== "ok") {
    return NextResponse.json(data);
  }

  const creatives = data.creatives as RpcCreative[];
  const link: LinkRow | null = linkRow;
  // A paused agency's review links stop working (phase37) — on every
  // address, including ones the proxy doesn't gate (the old vercel.app).
  if (link?.agencies?.suspended_at) {
    return NextResponse.json({ status: "not_found" });
  }

  if (body.pulse) {
    // A thumb pressed elsewhere counts as a change too (phase223).
    const pulseReactions = serviceRole ? await loadReactions(serviceRole, creatives.flatMap((c) => c.comments.map((m) => m.id))) : new Map();
    const fingerprint = createHash("sha1")
      .update(
        JSON.stringify([
          creatives.map((c) => [c.id, c.stage, c.exception, c.asset?.version_no ?? null, c.copy?.version_no ?? null, c.comments]),
          [...pulseReactions.entries()],
        ]),
      )
      .digest("hex");
    return NextResponse.json({ status: "ok", pulse: fingerprint });
  }

  const ids = creatives.map((c) => c.id);
  const commentIds = creatives.flatMap((c) => c.comments.map((m) => m.id));
  const clientLogoId = link?.projects?.clients?.logo_asset_id ?? null;
  // Logo and colours are a Growth-and-up feature (the spec's white-label
  // row; phase41): below that, review links keep Frank's own look.
  const branded = !!link && brandingAllowed(link.agencies?.plan);

  // The feed (phase67): every post of the project in grid order, by stage
  // only unless this link shares it. Checked against the token and passcode
  // again by its own function; started now so it runs alongside the rest.
  const feedPromise = anon
    .rpc("get_shared_review_feed", { p_token: token, p_passcode: passcode ?? null })
    .then(({ data: f }) => (f?.status === "ok" ? (f.feed as FeedRow[]) : null));

  // When each post last had a new version of anything the client reviews
  // (artwork, copy, VO, Text on Image, a thumbnail), to tell whether the
  // client's latest feedback has been worked on since (direct instruction:
  // a post the client has given feedback on waits for its rework before
  // it's listed again). Started now so it runs alongside the rest.
  const reworkedPromise: Promise<Map<string, string>> =
    serviceRole && ids.length
      ? Promise.all(
          REWORK_VERSION_TABLES.map((table) =>
            serviceRole!.from(table).select("creative_id, created_at").in("creative_id", ids).then((r) => (r.data ?? []) as { creative_id: string; created_at: string }[]),
          ),
        ).then((lists) => latestByCreative(lists.flat()), () => new Map())
      : Promise.resolve(new Map());

  // The comments' thumbs (phase223), alongside the rest.
  const reactionsPromise = serviceRole ? loadReactions(serviceRole, commentIds) : Promise.resolve(new Map<string, LinkReaction[]>());

  // Everything that only needs the validated token, at once.
  const [creativeRows, anchorRows, versionRows, settings, clientLogo, prefs, reviewPrefs] = serviceRole
    ? await Promise.all([
        // Every format a post goes out as (phase29) — get_shared_review
        // returns only the main one — its slide count, and when its artwork
        // was removed after going live (phase60), so the page says so.
        // Looked up for exactly the creatives that function just returned
        // for this validated token, nothing wider.
        ids.length
          ? serviceRole.from("creatives").select("id, formats, slide_count, sizes, artwork_removed_at, due_on, publish_on, thumbnail_text, slide_text, concept, reference_urls, team_user_ids, caption_count, headline_count").in("id", ids).then((r) => r.data ?? [])
          : [],
        // Each comment's anchor — get_shared_review returns only the text —
        // so a comment made at a moment in a video can show, and jump to,
        // it; and whether it was edited (phase75).
        commentIds.length
          ? serviceRole.from("comments").select("id, anchor, author_id, edited_at, for_client, client_source, creative_version_id, resolved_at, resolved_by, closed, closed_reason").in("id", commentIds).then((r) => r.data ?? [])
          : [],
        // Each creative's latest version, for its carousel slides (phase31).
        ids.length
          ? serviceRole
              .from("creative_versions")
              .select("id, creative_id, version_no, asset_id")
              .in("creative_id", ids)
              .order("version_no", { ascending: false })
              .then((r) => r.data ?? [])
          : [],
        // Per direct instruction, review links carry the agency's own colours
        // and logo. Only the theme and a signed logo URL leave the server;
        // the agency's id never does.
        branded
          ? serviceRole
              .from("agency_settings")
              .select("theme, logo_asset:assets(storage_key)")
              .eq("agency_id", link!.agency_id)
              .maybeSingle()
              .then((r) => r.data as unknown as { theme: Record<string, unknown> | null; logo_asset: { storage_key: string } | null } | null)
          : null,
        // The client's logo, beside the handle in the phone (direct
        // instruction): the link's project's client.
        clientLogoId
          ? serviceRole.from("assets").select("storage_key").eq("id", clientLogoId).maybeSingle().then((r) => r.data)
          : null,
        // The client's Preferences (phase70): how long Approved artwork is
        // kept, and whether the client can approve at all.
        link?.projects?.client_id
          ? serviceRole
              .from("client_preferences")
              .select("artwork_keep_days, client_can_approve")
              .eq("client_id", link.projects.client_id)
              .maybeSingle()
              .then((r) => r.data)
          : null,
        // How far back the list shows Approved posts (phase92), the
        // workspace's choice whatever its plan.
        link
          ? serviceRole
              .from("agency_settings")
              .select("review_approved_days")
              .eq("agency_id", link.agency_id)
              .maybeSingle()
              .then((r) => r.data as { review_approved_days: number | null } | null)
          : null,
      ])
    : [[], [], [], null, null, null, null];

  const formatsById = new Map<string, string[]>();
  const sizesById = new Map<string, unknown>();
  const slideCountById = new Map<string, number | null>();
  const removedById = new Map<string, string | null>();
  const dueOnById = new Map<string, string | null>();
  const publishOnById = new Map<string, string | null>();
  const slideTextById = new Map<string, string[]>();
  const thumbTextById = new Map<string, string | null>();
  for (const r of creativeRows) {
    dueOnById.set(r.id, r.due_on);
    publishOnById.set(r.id, (r as { publish_on?: string | null }).publish_on ?? null);
    slideTextById.set(r.id, (r as { slide_text?: string[] | null }).slide_text ?? []);
    thumbTextById.set(r.id, (r as { thumbnail_text?: string | null }).thumbnail_text ?? null);
    formatsById.set(r.id, r.formats);
    // Each format's chosen size (phase139).
    sizesById.set(r.id, (r as { sizes?: unknown }).sizes ?? {});
    slideCountById.set(r.id, r.slide_count);
    removedById.set(r.id, r.artwork_removed_at);
  }
  // Each post's brief, as a signed-in Client reads it (direct instruction):
  // its concept, references and team; Notes for Designer stay the team's.
  const briefRows = creativeRows as { id: string; concept?: string | null; reference_urls?: string[] | null; team_user_ids?: string[] | null }[];
  const teamIds = [...new Set(briefRows.flatMap((r) => r.team_user_ids ?? []))];
  const teamUsers =
    serviceRole && teamIds.length
      ? ((await serviceRole.from("users").select("id, name").in("id", teamIds)).data ?? [])
      : [];
  const nameOfUser = new Map(teamUsers.map((u) => [u.id as string, (u.name as string | null) ?? "Someone"]));
  const briefById = new Map(
    briefRows.map((r) => [
      r.id,
      {
        concept: r.concept ?? null,
        reference_urls: r.reference_urls ?? [],
        team: (r.team_user_ids ?? []).map((uid) => nameOfUser.get(uid) ?? "Someone"),
      },
    ]),
  );
  const reactionsById = await reactionsPromise;
  const anchorById = new Map<string, unknown>();
  for (const r of anchorRows) if (r.anchor) anchorById.set(r.id, r.anchor);
  const editedById = new Map(anchorRows.map((r) => [r.id, r.edited_at as string | null]));
  // Whether it's resolved: its pin or area glows until it is (direct
  // instruction, 8 Dec 2026).
  const resolvedById = new Map(anchorRows.map((r) => [r.id, !!r.resolved_at]));
  // Closed without being done (phase254): said on it, by whom and why.
  const closedRows = anchorRows.filter((r) => r.closed && r.resolved_at);
  const closerIds = [...new Set(closedRows.map((r) => r.resolved_by as string | null).filter((id): id is string => !!id))];
  const closers =
    serviceRole && closerIds.length ? ((await serviceRole.from("users").select("id, name").in("id", closerIds)).data ?? []) : [];
  const closedById = new Map(
    closedRows.map((r) => [
      r.id,
      {
        at: r.resolved_at as string,
        by: (closers.find((u) => u.id === r.resolved_by)?.name as string | undefined) ?? null,
        reason: (r.closed_reason as string | null) ?? null,
      },
    ]),
  );
  // The artwork version each comment was made on, so a pin or area shows
  // only on the version it was placed on (phase184).
  const versionOfComment = new Map(anchorRows.map((r) => [r.id, r.creative_version_id as string | null]));

  // Which comments are the client's (direct instruction: the list puts what
  // the client has already commented on after what's still to review). A
  // guest's comment always is; a signed-in author's is when their place in
  // this agency is at a client (phase63: never both sides).
  const authorIds = [...new Set(anchorRows.map((r) => r.author_id).filter((id): id is string => !!id))];
  const clientAuthors = new Set<string>();
  if (serviceRole && link && authorIds.length) {
    const { data: members } = await serviceRole
      .from("memberships")
      .select("user_id, client_id")
      .eq("agency_id", link.agency_id)
      .in("user_id", authorIds);
    for (const m of members ?? []) if (m.client_id) clientAuthors.add(m.user_id);
  }
  const fromClientById = new Map(anchorRows.map((r) => [r.id, !!r.for_client || !r.author_id || clientAuthors.has(r.author_id)]));
  // Logged by the team for the client (phase149): shown as the client's,
  // via whoever logged it.
  const clientName = link?.projects?.clients?.name ?? "The client";
  const viaById = new Map(anchorRows.filter((r) => r.for_client).map((r) => [r.id, r.client_source as string | null]));

  // The latest version's slides — the same version get_shared_review's
  // `asset` comes from.
  const latest = new Map<string, string>();
  const emptied = new Set<string>();
  for (const v of versionRows) {
    if (latest.has(v.creative_id)) continue;
    latest.set(v.creative_id, v.id);
    // Saved with every slide removed (phase32). get_shared_review's `asset`
    // skips a version with no file and falls back to the one before, so
    // it's cleared here instead.
    if (!v.asset_id) emptied.add(v.creative_id);
  }
  const slideRows =
    serviceRole && latest.size
      ? (((
          await serviceRole
            .from("creative_version_slides")
            .select("creative_version_id, position, asset:assets(storage_key, mime_type, filename)")
            .in("creative_version_id", [...latest.values()])
        ).data ?? []) as unknown as {
          creative_version_id: string;
          position: number;
          asset: { storage_key: string; mime_type: string; filename: string } | null;
        }[])
      : [];

  // A video's latest thumbnail with a file (phase118): the client sees it
  // beside the video.
  const thumbRows =
    serviceRole && creatives.length
      ? (((
          await serviceRole
            .from("thumbnail_versions")
            .select("creative_id, version_no, asset:assets(storage_key, filename)")
            .in("creative_id", creatives.map((c) => c.id))
            .not("asset_id", "is", null)
            .order("version_no", { ascending: false })
        ).data ?? []) as unknown as { creative_id: string; version_no: number; asset: { storage_key: string; filename: string } | null }[])
      : [];
  const thumbById = new Map<string, { version_no: number; storage_key: string; filename: string }>();
  for (const t of thumbRows) {
    if (t.asset && !thumbById.has(t.creative_id)) thumbById.set(t.creative_id, { version_no: t.version_no, ...t.asset });
  }

  // The Approved and Live posts the link doesn't share (phase166, direct
  // instruction): their artwork for the feed's tiles, the latest version's
  // (or a video's thumbnail), unless it's been removed. Only posts the feed
  // function returned for this token, so only this link's project.
  const feed = await feedPromise;
  // Shared, as the function says; before phase166 only shared posts had an id.
  const isShared = (e: FeedRow) => e.shared ?? !!e.id;
  const coverIds = (feed ?? []).filter((e) => e.id && !isShared(e)).map((e) => e.id!);
  // How each went live (phase185): found on Instagram, or set Live by hand,
  // for its tile's label and whether the real post stands for it.
  const feedIds = (feed ?? []).filter((e) => e.id).map((e) => e.id!);
  const liveSourceById = new Map<string, string>();
  if (serviceRole && feedIds.length) {
    const { data: sources } = await serviceRole.from("post_live_dates").select("creative_id, source").in("creative_id", feedIds);
    for (const r of sources ?? []) liveSourceById.set(r.creative_id as string, r.source as string);
  }
  const coverById = new Map<string, { storage_key: string; mime_type: string }>();
  if (serviceRole && coverIds.length) {
    const [{ data: kept }, { data: versions }, { data: thumbs }] = await Promise.all([
      serviceRole.from("creatives").select("id").in("id", coverIds).is("artwork_removed_at", null),
      serviceRole
        .from("creative_versions")
        .select("creative_id, version_no, asset:assets(storage_key, mime_type)")
        .in("creative_id", coverIds)
        .order("version_no", { ascending: false }),
      serviceRole
        .from("thumbnail_versions")
        .select("creative_id, version_no, asset:assets(storage_key, mime_type)")
        .in("creative_id", coverIds)
        .not("asset_id", "is", null)
        .order("version_no", { ascending: false }),
    ]);
    const keptIds = new Set((kept ?? []).map((r) => r.id as string));
    type CoverRow = { creative_id: string; asset: { storage_key: string; mime_type: string } | null };
    // A thumbnail first, as the feed shows a video; else the latest
    // version's artwork (none when it was saved with nothing).
    const seen = new Set<string>();
    for (const t of (thumbs ?? []) as unknown as CoverRow[])
      if (keptIds.has(t.creative_id) && t.asset && !seen.has(t.creative_id)) {
        seen.add(t.creative_id);
        coverById.set(t.creative_id, t.asset);
      }
    for (const v of (versions ?? []) as unknown as CoverRow[]) {
      if (seen.has(v.creative_id)) continue;
      seen.add(v.creative_id);
      if (keptIds.has(v.creative_id) && v.asset) coverById.set(v.creative_id, v.asset);
    }
  }

  // Every file the page shows — each post's artwork, each slide, and the two
  // logos — signed in one request rather than one at a time. Signed here
  // because a visitor has no session to read storage with.
  const keys = new Set<string>();
  // Each artwork's lighter copy too (lib/artwork-preview.ts), shown where it
  // exists; a missing one just doesn't sign.
  // And the small copy of each post's artwork and thumbnail, for the feed
  // grid's tiles.
  for (const c of creatives)
    if (c.asset?.storage_key && !emptied.has(c.id))
      keys.add(c.asset.storage_key).add(previewKey(c.asset.storage_key)).add(thumbKey(c.asset.storage_key)).add(largeKey(c.asset.storage_key));
  for (const r of slideRows) if (r.asset) keys.add(r.asset.storage_key).add(previewKey(r.asset.storage_key)).add(thumbKey(r.asset.storage_key)).add(largeKey(r.asset.storage_key));
  for (const t of thumbById.values()) keys.add(t.storage_key).add(previewKey(t.storage_key)).add(thumbKey(t.storage_key));
  for (const a of coverById.values()) keys.add(a.storage_key).add(previewKey(a.storage_key)).add(thumbKey(a.storage_key));
  if (settings?.logo_asset) keys.add(settings.logo_asset.storage_key);
  if (clientLogo) keys.add(clientLogo.storage_key);
  const signedByKey = new Map<string, string>();
  if (serviceRole && keys.size) {
    const { data: signed } = await serviceRole.storage.from("assets").createSignedUrls([...keys], 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) signedByKey.set(s.path, s.signedUrl);
  }
  const signedUrl = (key: string | null | undefined) => (key ? (signedByKey.get(key) ?? null) : null);
  // For showing artwork: its copy if there is one, else the original, else
  // the 400px copy kept once the original was removed (phase219).
  const artworkUrl = (key: string) => signedUrl(previewKey(key)) ?? signedUrl(key) ?? signedUrl(thumbKey(key));
  // For a small tile: its small copy, else as above.
  const smallUrl = (key: string) => signedUrl(thumbKey(key)) ?? artworkUrl(key);

  const creativeOf = new Map([...latest].map(([cid, vid]) => [vid, cid]));
  // Shown larger than a phone (a web page or an email's desktop window, an
  // iPad): the large copy, else the original, as the lighter 1080px copy
  // looked soft there (reported directly, 20 Dec 2026).
  const shownLarge = (cid: string) => {
    const formats = formatsById.get(cid) ?? [creatives.find((c) => c.id === cid)?.format ?? null];
    return formats.some((f) => !!f && postTemplate(f).device !== "phone");
  };
  const fullUrl = (key: string) => signedUrl(largeKey(key)) ?? signedUrl(key) ?? artworkUrl(key);
  const slidesById = new Map<string, { position: number; signed_url: string | null; mime_type: string; filename: string }[]>();
  for (const r of slideRows) {
    if (!r.asset) continue;
    const cid = creativeOf.get(r.creative_version_id)!;
    const list = slidesById.get(cid) ?? [];
    const url = shownLarge(cid) ? fullUrl(r.asset.storage_key) : artworkUrl(r.asset.storage_key);
    list.push({ position: r.position, signed_url: url, mime_type: r.asset.mime_type, filename: r.asset.filename });
    slidesById.set(cid, list);
  }
  for (const list of slidesById.values()) list.sort((a, b) => a.position - b.position);

  const reworkedAt = await reworkedPromise;
  const signedCreatives = creatives.map((raw) => {
    const asset = emptied.has(raw.id) ? null : raw.asset;
    return {
      ...raw,
      formats: formatsById.get(raw.id) ?? [raw.format],
      sizes: sizesById.get(raw.id) ?? {},
      slides: slidesById.get(raw.id) ?? [],
      slide_count: slideCountById.get(raw.id) ?? null,
      // A Meta ad's numbers of captions and headlines (phase224).
      ...(() => {
        const r = (creativeRows as { id: string; caption_count?: number; headline_count?: number }[]).find((x) => x.id === raw.id);
        return { caption_count: r?.caption_count ?? 3, headline_count: r?.headline_count ?? 5 };
      })(),
      artwork_removed_at: removedById.get(raw.id) ?? null,
      // A continuous project's Live Date, for the date after the post's
      // name in the list (scheduled_at comes from get_shared_review).
      due_on: dueOnById.get(raw.id) ?? null,
      publish_on: publishOnById.get(raw.id) ?? null,
      slide_text: slideTextById.get(raw.id) ?? [],
      brief: briefById.get(raw.id) ?? null,
      // A video's thumbnail and its words (phase118); no storage key leaves.
      thumbnail: (() => {
        const t = thumbById.get(raw.id);
        return t
          ? { version_no: t.version_no, filename: t.filename, signed_url: artworkUrl(t.storage_key), small_url: smallUrl(t.storage_key) }
          : null;
      })(),
      thumbnail_text: thumbTextById.get(raw.id) ?? null,
      // The client's latest comment is newer than the post's latest
      // version: their feedback is still to be worked on.
      awaiting_rework: awaitingRework(raw.comments.filter((m) => fromClientById.get(m.id)).at(-1)?.created_at, reworkedAt.get(raw.id)),
      comments: raw.comments.map((m) => ({
        ...m,
        ...(viaById.has(m.id) ? { author_name: clientName, via: viaText(m.author_name, viaById.get(m.id)) } : {}),
        anchor: anchorById.get(m.id) ?? null,
        on_shown_version: !!versionOfComment.get(m.id) && versionOfComment.get(m.id) === latest.get(raw.id),
        from_client: fromClientById.get(m.id) ?? false,
        edited_at: editedById.get(m.id) ?? null,
        resolved: resolvedById.get(m.id) ?? false,
        closed: closedById.get(m.id) ?? null,
        reactions: reactionsById.get(m.id) ?? [],
      })),
      // A fresh asset object that never includes storage_key, rather than
      // spreading the original and overwriting it — `{ ...asset,
      // storage_key: undefined }` still leaves the key present (just
      // undefined), which only disappears because JSON.stringify drops
      // undefined values. That's an accident to rely on, not a guarantee.
      asset: asset
        ? {
            version_no: asset.version_no,
            mime_type: asset.mime_type,
            filename: asset.filename,
            signed_url: serviceRole ? (shownLarge(raw.id) ? fullUrl(asset.storage_key) : artworkUrl(asset.storage_key)) : null,
            small_url: serviceRole ? smallUrl(asset.storage_key) : null,
          }
        : null,
    };
  });

  const branding = branded
    ? { theme: settings?.theme ?? null, logo_url: signedUrl(settings?.logo_asset?.storage_key) }
    : { theme: null, logo_url: null };

  return NextResponse.json({
    ...data,
    // A client that can't approve (phase70) gets no Approve, whatever the
    // link says; submit_shared_approval refuses it too.
    can_approve: data.can_approve && (prefs?.client_can_approve ?? true),
    artwork_keep_days: prefs?.artwork_keep_days ?? 7,
    // Days of Approved posts the list shows (phase92): the workspace's
    // choice, null for Always, 14 where it has no settings yet.
    approved_days: reviewPrefs ? reviewPrefs.review_approved_days : 14,
    creatives: signedCreatives,
    branding,
    client_logo_url: signedUrl(clientLogo?.storage_key),
    // Whose review this is (direct instruction: the client's name was
    // missing): the link's project's client.
    client_name: link?.projects?.clients?.name ?? null,
    // Its id, for the client's name to open its page in Frank (direct
    // instruction); only someone signed in with access gets anywhere there.
    client_id: link?.projects?.client_id ?? null,
    // The agency's name, beside Frank's at the top (its initial when it has
    // no logo, or its plan doesn't show one).
    agency_name: link?.agencies?.name ?? null,
    // The posts this link was made for (direct instruction: a link opened on
    // whichever other post was waiting): the one post, or the ones picked;
    // null for a link to the whole project. Every link also shows the
    // project's other posts in Client Review (phase69); the page opens on
    // these and lists them first, the rest under their own heading.
    sent_ids: sentIds(link, ids),
    // The feed's entries; a post the link doesn't share keeps its id only
    // for its artwork's small copy here (phase166), never a storage key.
    feed: feed?.map((row) => {
      const shared = isShared(row);
      const e = { ...row };
      delete e.shared;
      const cover = !shared && e.id ? coverById.get(e.id) : undefined;
      return {
        ...e,
        id: shared ? e.id : null,
        live_source: (e.id && liveSourceById.get(e.id)) || null,
        ...(cover ? { cover_url: smallUrl(cover.storage_key), cover_video: cover.mime_type.startsWith("video/") } : {}),
      };
    }) ?? null,
  });
}

// One of the feed function's entries (phase67, phase166).
type FeedRow = { id: string | null; shared?: boolean; name?: string | null; date?: string | null; stage: number; language?: string | null; reel: boolean };

function sentIds(link: LinkRow | null, shown: string[]): string[] | null {
  const chosen = link?.scope === "one" ? [link.creative_id] : link?.scope === "pick" ? (link.picked_creatives ?? []) : null;
  return chosen ? chosen.filter((id): id is string => !!id && shown.includes(id)) : null;
}

// The link's own row, as read above.
interface LinkRow {
  agency_id: string;
  scope: "pending" | "all" | "one" | "pick";
  creative_id: string | null;
  picked_creatives: string[] | null;
  agencies: { name: string; suspended_at: string | null; plan: string | null } | null;
  projects: { client_id: string; clients: { name: string; logo_asset_id: string | null } | null } | null;
}
