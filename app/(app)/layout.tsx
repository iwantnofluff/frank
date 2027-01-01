import { redirect } from "next/navigation";
import { HydrationBoundary, QueryClient, dehydrate } from "@tanstack/react-query";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { asAppearance, appearanceScript } from "@/lib/appearance";
import { AppearanceProvider } from "@/components/app-shell/Appearance";
import { asDisplaySize } from "@/lib/display-size";
import { DisplaySizeProvider } from "@/components/app-shell/DisplaySize";
import { AppShell } from "@/components/app-shell/AppShell";
import { initials } from "@/lib/initials";
import { pageSeed } from "@/lib/page-seed";
import { SeedOnStart } from "@/components/ui/SeedOnStart";
import { isStaffServer } from "@/lib/is-staff-server";
import { railSeed } from "@/lib/rail-seed";
import { fetchStarredClients, type StarredClient } from "@/lib/page-data";
import { fetchStarredProjects, STARRED_PROJECTS_KEY, type StarredProject } from "@/lib/starred-projects";

// The middleware already redirects unauthenticated requests to /login; this
// check is a second, independent layer rather than the only one — the same
// "don't trust a single gate" principle the schema's RLS policies apply to
// data access.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const requestHeaders = await headers();

  // A deactivated or removed person still holds a valid session; RLS already
  // shows them nothing, but they'd see an empty app with no explanation.
  // Not asked again where the proxy has just found them a member of this
  // address's workspace (x-frank-member, set only by the proxy).
  const verified = requestHeaders.get("x-frank-member") === "1";
  const { data: active } = verified
    ? { data: [{ id: "verified" }] }
    : await supabase
        .from("memberships")
        .select("id")
        .eq("user_id", user.id)
        .is("removed_at", null)
        .not("accepted_at", "is", null)
        .limit(1);
  if (!active?.length) {
    // RLS hides every row of an agency the caller is no longer in, so the
    // name comes from the service-role client — read only, only their own row.
    const { data: last } = await createServiceRoleClient()
      .from("memberships")
      .select("agencies(name)")
      .eq("user_id", user.id)
      .not("removed_at", "is", null)
      .order("removed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const name = (last?.agencies as unknown as { name: string } | null)?.name;
    redirect(name ? `/access-removed?agency=${encodeURIComponent(name)}` : "/access-removed");
  }

  // The page's client for the rail (x-frank-path, set by the proxy), read
  // alongside the profile so the first paint names it.
  // And the starred clients and projects, so the rail is drawn with them in place.
  // Left to the browser if this fails, as before.
  const [{ data: profile }, seed, starred, starredClients, opening, team] = await Promise.all([
    supabase.from("users").select("name, display_size, appearance").eq("id", user.id).maybeSingle(),
    railSeed(supabase, requestHeaders.get("x-frank-path")),
    fetchStarredProjects(supabase).catch((): StarredProject[] | null => null),
    fetchStarredClients(supabase).catch((): StarredClient[] | null => null),
    // And what the page opens with.
    pageSeed(supabase, user.id, requestHeaders.get("x-frank-path")),
    // Whether they're the team: the Dashboard, first on the rail, is theirs only.
    isStaffServer(supabase),
  ]);

  const userInitials = initials(profile?.name, user.email ?? "?");

  // Who's signed in, handed to the browser with the page (useCurrentUser),
  // so the server's drawing and the browser's first agree on it, and the
  // queries that need it start at once rather than after the browser has
  // looked for itself. The plain HydrationBoundary: nothing above has asked
  // for it yet, so it's filled in on the first draw (SeedQueries' first-draw
  // handling is the post page's, and must stay its own).
  const queryClient = new QueryClient();
  queryClient.setQueryData(["current-user"], user);
  if (starred) queryClient.setQueryData(STARRED_PROJECTS_KEY, starred);
  if (starredClients) queryClient.setQueryData(["starred-clients"], starredClients);

  // How large Frank is for them (phase260), and light or dark (phase261),
  // said before anything's drawn.
  const size = asDisplaySize(profile?.display_size);
  const appearance = asAppearance(profile?.appearance);
  const looks = (size === "compact" ? "" : `document.documentElement.dataset.size="${size}";`) + appearanceScript(appearance);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SeedOnStart state={opening} />
      {looks && <script dangerouslySetInnerHTML={{ __html: looks }} />}
      <DisplaySizeProvider initial={size}>
      <AppearanceProvider initial={appearance}>
      <AppShell
        userInitials={userInitials}
        userName={profile?.name ?? null}
        userEmail={user.email ?? ""}
        railSeed={seed}
        team={team}
      >
        {children}
      </AppShell>
      </AppearanceProvider>
      </DisplaySizeProvider>
    </HydrationBoundary>
  );
}
