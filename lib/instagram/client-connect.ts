import type { SupabaseClient } from "@supabase/supabase-js";
import { instagramConfigured } from "./api";

// A client's own people connecting its Instagram from their own sign-in
// (decided directly, 4 Dec 2026), beside the agency's Connect and Send
// Link. Off until Meta grants Frank Advanced Access, when only accounts
// added as testers could connect: INSTAGRAM_CLIENT_CONNECT=on turns it on,
// per environment.
export function clientConnectOn(): boolean {
  return process.env.INSTAGRAM_CLIENT_CONNECT === "on" && instagramConfigured();
}

// Whether this signed-in person is one of the client's own (a membership
// on that client, not removed), read as themselves.
export async function isClientsOwn(supabase: SupabaseClient, userId: string, clientId: string): Promise<boolean> {
  const { data } = await supabase
    .from("memberships")
    .select("id")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .is("removed_at", null)
    .maybeSingle();
  return !!data;
}
