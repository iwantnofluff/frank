# Meta App Review: Advanced Access for Instagram

What Frank needs from Meta, and how to ask for it, so any agency's clients can connect their own Instagram. Written 4 December 2026. Meta's pages change; check them before submitting.

## What to ask for

Advanced Access to **`instagram_business_basic`** only, under "API setup with Instagram login" (the Instagram app, not the Facebook app). Frank reads a connected account's profile and posts to show them in the Feed Preview, and finds when a planned post went live. It never posts, comments or messages, so ask for nothing else: unneeded permissions are a common reason for rejection.

Standard Access, which Frank has now, covers only accounts added as testers in Meta's dashboard. That's how No Fluff's 11 client accounts are connected. Advanced Access is what lets accounts Frank doesn't own or manage connect, and it needs both App Review and Business Verification.

## Before submitting

1. **Business Verification** for No Fluff Pvt Ltd in Meta Business Settings (company documents and a matching website, phone and address).
2. **App settings → Basic** (on the Instagram app):
   - App icon (1024 × 1024) and category.
   - Privacy policy: `https://beingfrank.app/privacy`
   - App domains: `beingfrank.app` (already added, with `staging.beingfrank.app`).
3. **Instagram → API setup with Instagram login → Business login settings:**
   - Redirect URL: `https://beingfrank.app/api/connections/instagram/callback`
   - Deauthorize callback: `https://beingfrank.app/api/connections/instagram/deauthorize`
   - Data deletion request: `https://beingfrank.app/api/connections/instagram/data-deletion`
4. **A successful API call** with the permission: done. Frank reads the connected accounts' feeds every day.
5. **The reviewer's workspace** is usable: "Frank Review" at `https://frankreview.beingfrank.app`, sign-in `raj+frankreview@nofluff.in` (password with you, not written here). Its trial was extended to 2 February 2027 on 4 December 2026. If the review runs longer, extend it again.

## Usage description (for the permission's box)

> Frank is a content planning and approval tool for social media agencies. An agency connects each client's Instagram professional account, or sends the client a link to connect it themselves; the client signs in with Instagram, so Frank never sees their password. With `instagram_business_basic`, Frank reads the account's username, profile picture, follower and post counts, and its recent posts. It shows them in a feed preview beside the agency's planned posts, so the client can see how the planned posts will look on their profile before approving them, and it records when a planned post went live. Frank only reads; it never publishes, comments or messages. Clients can disconnect at any time, and the deauthorize and data deletion callbacks remove the account and its token.

## Instructions for the reviewer

> 1. Go to https://frankreview.beingfrank.app and sign in with the credentials above.
> 2. Click the account initials at the top right → Workspace Settings → Connections → Instagram. "Demo Client" is listed as not connected.
> 3. Click Connect Instagram and sign in with an Instagram professional (Business or Creator) test account. Frank asks only for basic profile and media access.
> 4. Back in Frank, Demo Client shows the account's username and followers.
> 5. Open Clients → Demo Client → Autumn Launch → Autumn Collection, then the Feed view. The planned post, marked with its status, sits above the account's real posts, read with `instagram_business_basic`.
> 6. To remove it, click Disconnect on the Connections page; the account and its token are deleted.

## Rejected, December 2026: the screencast

Meta allowed the use case and rejected only the recording: "the submitted screencast fails to demonstrate the end-to-end experience of the use case". It asked for the complete login flow, someone granting the permission, the feature end to end, English, and captions. The recording below replaces the first one.

## The screencast (one take, three to four minutes)

**Set up:**
- An Instagram Business or Creator account with several posts, that can be signed in to on camera: a tester account, as Frank has Standard Access until this is approved. Have its password and any login code ready, and no client's private account.
- If the account has been connected to Frank before, see in the trial run whether Instagram still shows its permission screen. Only if it doesn't, remove Frank in Instagram's settings, under apps and websites. **That disconnects the account in every Frank workspace** and deletes the live dates Frank found from it, so never do it on a client's account.
- Demo Client says Not connected. Autumn Collection is at Client Review, with a Planned Date ahead.
- A new private browser window, so both Frank and Instagram start signed out. Browser and Instagram in English.
- Window full screen, 1440 wide or less, recorded at 1080p or better. Large mouse pointer, and the mouse rather than the keyboard. No sound: reviewers don't listen.
- **Do a full trial run first.** Signing in to Instagram partway through once made it refuse the connection (docs/parity-gaps.md). If it does, sign in at instagram.com on camera first, then Connect Instagram.

**Record, with a caption on each step** (pause two seconds on each):
1. Frank's sign-in page, signed out. "Frank: content planning and approval for social media agencies." Sign in.
2. Settings → Connections → Instagram: Demo Client, Not connected. "The agency connects its client's Instagram account."
3. Click **Connect Instagram**. "This opens Instagram's own login."
4. Instagram's login page: type the username and password. "The account owner signs in with Instagram. Frank never sees the password."
5. Instagram's permission screen: hold for five seconds, then Allow. "The user grants instagram_business_basic: profile and posts, read only."
6. Back in Frank, connected: "Read with instagram_business_basic: username and follower count."
7. Clients → Demo Client → Autumn Launch → Autumn Collection. "A planned post, not yet on Instagram."
8. **Feed**: "The profile picture, name, counts and recent posts are read with instagram_business_basic. The first tile, marked Client Review, is the agency's planned post, held in Frank." Open one of the real posts.
9. "The client sees how the planned post will look on their profile, then approves it." Show Approve.
10. Connections → **Disconnect**: "Disconnecting deletes the account and its token from Frank."

Don't cut between Connect Instagram and the return to Frank: that is the part Meta said was missing. Blur the password only if Instagram shows it.

## Notes for the resubmission

> We have recorded a new screencast, in response to the feedback on the previous one. It shows, in one uncut take with captions: signing in to Frank from logged out (0:00), clicking Connect Instagram and the complete Instagram login (0:00), the user granting instagram_business_basic (0:00), and the feature that uses it: the account's profile and recent posts shown in Frank's feed preview beside a planned post (0:00), then disconnecting (0:00). Frank uses Instagram API with Instagram Login. It is not a server-to-server app and does not use a system user token; the login shown is the one every user sees. Frank only reads; it never publishes, comments or messages.

Put the real times in place of 0:00.

## After Meta approves

1. Done for live, 25 Dec 2026. In Vercel, add `INSTAGRAM_CLIENT_CONNECT=on` to the live project (and staging, if you want it there), then redeploy. Clients signed in to Frank then see **Connect Instagram** in their Feed Preview. Until then they're told their agency will connect it.
2. Done, 25 Dec 2026. Remove the "Clients can connect only after Meta approves Frank" gap in `docs/parity-gaps.md`.
