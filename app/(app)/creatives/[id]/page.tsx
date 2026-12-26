import { QueryClient, dehydrate } from "@tanstack/react-query";
import { SeedOnStart } from "@/components/ui/SeedOnStart";
import { SeedQueries } from "@/components/ui/SeedQueries";
import { createClient } from "@/lib/supabase/server";
import { previewKey, thumbKey } from "@/lib/artwork-preview";
import { fetchMyAgency } from "@/lib/page-data";
import { CREATIVE_SELECT, CREATIVE_VERSIONS_SELECT, versionSlides, type CreativeVersionRow } from "@/lib/creative-queries";
import { CreativeReviewPage } from "./CreativeReviewPage";

// A post's page. Its artwork used to wait for the page to load, then for
// the post's versions, then for a link to the file, one after the other
// (direct instruction: it showed late). The server now reads the post, its
// versions and links to the latest version's images, through the person's
// own session, and hands them to the page, so the image is in the first
// HTML. Who's looking comes too, put in place as the page starts
// (SeedOnStart) rather than drawn: the page holds its artwork back until it
// knows, its size depending on it. Anything that fails here the page simply fetches itself, as before.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const queryClient = new QueryClient();
  const onStart = new QueryClient();

  const [creative, versions] = await Promise.all([
    supabase.from("creatives").select(CREATIVE_SELECT).eq("id", id).maybeSingle(),
    supabase.from("creative_versions").select(CREATIVE_VERSIONS_SELECT).eq("creative_id", id).order("version_no", { ascending: false }),
    supabase.auth
      .getClaims()
      .then(async ({ data }) => {
        const userId = data?.claims.sub;
        if (userId) onStart.setQueryData(["my-agency", userId], await fetchMyAgency(supabase, userId));
      })
      .catch(() => {}),
  ]);
  if (creative.data) queryClient.setQueryData(["creative", id], creative.data);
  if (versions.data) {
    const rows = versions.data as unknown as CreativeVersionRow[];
    queryClient.setQueryData(["creative-versions", id], rows);
    // The latest version's images (the page opens on it), signed in one go.
    const keys = versionSlides(rows[0])
      .filter((s) => s.asset.mime_type.startsWith("image/"))
      .map((s) => s.asset.storage_key);
    if (keys.length) {
      // Each image's lighter copy where it has one (lib/artwork-preview.ts),
      // its original otherwise, under the key the page reads (useArtworkUrl).
      const { data: signed } = await supabase.storage
        .from("assets")
        .createSignedUrls([...keys.map(previewKey), ...keys, ...keys.map(thumbKey)], 3600);
      const ok = new Map((signed ?? []).filter((s) => s.path && s.signedUrl && !s.error).map((s) => [s.path!, s.signedUrl]));
      for (const key of keys) {
        // Last, the 400px copy kept once the original was removed (phase219).
        const url = ok.get(previewKey(key)) ?? ok.get(key) ?? ok.get(thumbKey(key));
        if (url) queryClient.setQueryData(["artwork-url", key], url);
      }
    }
  }

  return (
    <SeedQueries state={dehydrate(queryClient)}>
      <SeedOnStart state={dehydrate(onStart)} />
      <CreativeReviewPage id={id} />
    </SeedQueries>
  );
}
