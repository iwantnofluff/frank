import { AuthPanel } from "@/components/ui/AuthPanel";

import { use } from "react";

// Where Meta points someone who asked for their Instagram data to be
// deleted (phase54). Frank deletes it as the request arrives, so the
// answer is always that it's done.
export default function InstagramDataDeletionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { code } = use(searchParams);
  return (
    <div className="authwrap">
      <AuthPanel title={<>Your Instagram data is deleted</>} sub={<>Frank has deleted what it held about your Instagram account: its username, profile picture, follower and post counts, including each day&rsquo;s, and the access that let Frank read your posts. It has also deleted the links, IDs, times and like and comment counts of your posts it had matched to planned posts, and those figures in any saved reports, with the analysis written from them. Frank never stored your posts&rsquo; captions, images or videos. {typeof code === "string" && ` Confirmation code: ${code}.`}</>} />
    </div>
  );
}
