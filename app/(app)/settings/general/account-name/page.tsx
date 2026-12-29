import { redirect } from "next/navigation";

// The name's old page, now part of Workspace Profile.
export default function Page() {
  redirect("/settings/general/workspace");
}
