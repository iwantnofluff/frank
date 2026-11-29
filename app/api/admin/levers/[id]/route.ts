import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/admin/require-platform-admin";
import { LEVER_COLUMNS, leverInput } from "@/lib/levers";

// Changing a lever, or switching it on or off (never deleted, so concepts
// tagged with it keep their tag). Platform admins only.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  let update: Record<string, unknown>;
  if (Object.keys(body).length === 1 && typeof body.active === "boolean") {
    update = { active: body.active };
  } else {
    const input = leverInput(body);
    if ("error" in input) return NextResponse.json({ error: input.error }, { status: 400 });
    update = input.value;
  }
  const { data, error } = await auth.admin
    .from("framework_levers")
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select(LEVER_COLUMNS)
    .maybeSingle();
  if (error) {
    const taken = error.code === "23505";
    return NextResponse.json({ error: taken ? "That framework already has a lever of that name" : "Couldn't save the lever" }, { status: taken ? 409 : 500 });
  }
  if (!data) return NextResponse.json({ error: "That lever no longer exists" }, { status: 404 });
  return NextResponse.json({ lever: data });
}
