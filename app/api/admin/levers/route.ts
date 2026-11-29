import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/admin/require-platform-admin";
import { LEVER_COLUMNS, leverInput } from "@/lib/levers";

// Frank Admin → Concepts → Lever Library (phase175): every lever, switched
// off ones too, and adding one. Platform admins only; written through the
// service role, as framework_levers has no write policy.
export async function GET() {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;
  const { data, error } = await auth.admin.from("framework_levers").select(LEVER_COLUMNS).order("framework").order("position").order("name");
  if (error) return NextResponse.json({ error: "Couldn't load the levers" }, { status: 500 });
  return NextResponse.json({ levers: data });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;
  const input = leverInput((await request.json().catch(() => ({}))) as Record<string, unknown>);
  if ("error" in input) return NextResponse.json({ error: input.error }, { status: 400 });
  const { data: last } = await auth.admin
    .from("framework_levers")
    .select("position")
    .eq("framework", input.value.framework)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await auth.admin
    .from("framework_levers")
    .insert({ ...input.value, position: ((last?.position as number | undefined) ?? 0) + 1 })
    .select(LEVER_COLUMNS)
    .single();
  if (error) {
    const taken = error.code === "23505";
    return NextResponse.json({ error: taken ? "That framework already has a lever of that name" : "Couldn't add the lever" }, { status: taken ? 409 : 500 });
  }
  return NextResponse.json({ lever: data }, { status: 201 });
}
