import { redirect } from "next/navigation";

// An old address: now General's Customisation.
export default function Page() {
  redirect("/settings/general/customisation");
}
