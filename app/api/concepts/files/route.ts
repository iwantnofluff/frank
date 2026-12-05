import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

// The files a request to the concept generator was given to build on
// (phase193). Assets and their stored files have no delete rule, so their
// clearing up is here, each case checked as the caller first:
// - deleteRequestId: delete a request (Owners' and Admins', by the
//   database's own rule, as the caller) and then its uploads;
// - discardAssetIds: uploads the caller made for a request that never
//   happened (the window cancelled, or planning failed), and only while no
//   request lists them.
const FOLDER = "/concept-references/";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { deleteRequestId?: string; discardAssetIds?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const admin = createServiceRoleClient();

  if (typeof body.deleteRequestId === "string") {
    const { data: req } = await supabase
      .from("concept_requests")
      .select("id, agency_id, reference_asset_ids")
      .eq("id", body.deleteRequestId)
      .maybeSingle();
    if (!req) return NextResponse.json({ error: "That request isn't available" }, { status: 404 });
    // Deleted as the caller: a blocked delete returns no row.
    const { data: gone, error } = await supabase.from("concept_requests").delete().eq("id", req.id).select("id");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!gone?.length) return NextResponse.json({ error: "Only Owners and Admins can delete a request." }, { status: 403 });
    const removed = await removeAssets(admin, (req.reference_asset_ids as string[] | null) ?? [], req.agency_id as string);
    return NextResponse.json({ deleted: true, removed });
  }

  if (Array.isArray(body.discardAssetIds)) {
    const ids = [...new Set(body.discardAssetIds.filter((x) => typeof x === "string"))].slice(0, 5);
    if (!ids.length) return NextResponse.json({ removed: 0 });
    // The caller's own uploads for a request, that no request lists.
    const { data: rows } = await admin.from("assets").select("id, agency_id, storage_key, created_by").in("id", ids);
    const mine = (rows ?? []).filter((a) => a.created_by === user.id && (a.storage_key as string).includes(FOLDER));
    const { data: used } = mine.length
      ? await admin.from("concept_requests").select("id").overlaps("reference_asset_ids", mine.map((a) => a.id as string)).limit(1)
      : { data: [] };
    if (used?.length) return NextResponse.json({ error: "These files belong to a request" }, { status: 409 });
    let removed = 0;
    for (const agencyId of new Set(mine.map((a) => a.agency_id as string))) {
      removed += await removeAssets(admin, mine.filter((a) => a.agency_id === agencyId).map((a) => a.id as string), agencyId);
    }
    return NextResponse.json({ removed });
  }

  return NextResponse.json({ error: "Nothing to do" }, { status: 400 });
}

// The rows and their files, only this workspace's concept uploads. A file
// that's already gone isn't an error; the count says what was removed.
async function removeAssets(admin: ReturnType<typeof createServiceRoleClient>, ids: string[], agencyId: string): Promise<number> {
  if (!ids.length) return 0;
  const { data: rows } = await admin.from("assets").select("id, storage_key").in("id", ids).eq("agency_id", agencyId);
  const ours = (rows ?? []).filter((a) => (a.storage_key as string).startsWith(`${agencyId}${FOLDER}`));
  if (!ours.length) return 0;
  await admin.storage.from("assets").remove(ours.map((a) => a.storage_key as string));
  const { data: deleted } = await admin
    .from("assets")
    .delete()
    .in("id", ours.map((a) => a.id as string))
    .select("id");
  return deleted?.length ?? 0;
}
