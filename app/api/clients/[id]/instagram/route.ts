import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { liveFeed } from "@/lib/instagram/store";
import { clientConnectOn, isClientsOwn } from "@/lib/instagram/client-connect";

// A client's live Instagram feed (phase54), for anyone on the agency who
// can see the client: RLS on clients decides, then the server reads the
// token and Instagram with the service role. It also says who's looking
// (the agency's team, or one of the client's own), and whether they may
// connect it themselves (lib/instagram/client-connect.ts).
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const { data: client } = await supabase.from("clients").select("id").eq("id", id).maybeSingle();
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });
  // A later page (Instagram's own cursor), as the grid scrolls.
  const after = new URL(request.url).searchParams.get("after");
  if (after && !/^[\w=-]{1,400}$/.test(after)) return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
  const own = await isClientsOwn(supabase, user.id, id);
  const feed = await liveFeed(createServiceRoleClient(), id, after);
  return NextResponse.json({ ...feed, viewer: own ? "client" : "staff", canConnect: own && clientConnectOn() });
}
