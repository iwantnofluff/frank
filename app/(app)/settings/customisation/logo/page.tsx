import { redirect } from "next/navigation";

// An old address: now General's Workspace Profile.
export default function Page() {
  redirect("/settings/general/workspace");
}
