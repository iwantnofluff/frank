import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isStaffServer } from "@/lib/is-staff-server";
import { HomePage } from "@/components/home/HomePage";

// The team's Home (decided directly, 27 Dec 2026), first after signing in.
// A client's people have no Home yet: their clients page, as before.
export default async function Page() {
  if (!(await isStaffServer(await createClient()))) redirect("/dashboard");
  return <HomePage />;
}
