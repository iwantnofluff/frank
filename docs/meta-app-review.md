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
> 2. Open Settings → Connections → Instagram. "Demo Client" is listed as not connected.
> 3. Click Connect and sign in with an Instagram professional (Business or Creator) test account. Frank asks only for basic profile and media access.
> 4. Back in Frank, Demo Client shows the account's username and followers.
> 5. Open Clients → Demo Client → Autumn Launch → Autumn Collection, then the Feed view. The planned post, marked Planned, sits above the account's real posts, read with `instagram_business_basic`.
> 6. To remove it, click Disconnect on the Connections page; the account and its token are deleted.

## The screencast (one take, about two minutes)

Record it on `frankreview.beingfrank.app` with a real Instagram professional account you can sign in to on camera, in English.

1. Signed out: show the sign-in page, then sign in as the reviewer.
2. Settings → Connections → Instagram: Demo Client, not connected. Click **Connect**.
3. Instagram's own sign-in and permission screen, showing the basic access it asks for. Accept.
4. Back on Frank: the account's username, followers and "connected by". Point at them.
5. The post (Autumn Collection) → **Feed**: the real profile header and posts, the planned post on top. Open one real post to show it opens on Instagram.
6. Back on Connections: **Disconnect**, and the account goes.

## After Meta approves

1. In Vercel, add `INSTAGRAM_CLIENT_CONNECT=on` to the live project (and staging, if you want it there), then redeploy. Clients signed in to Frank then see **Connect Instagram** in their Feed Preview. Until then they're told their agency will connect it.
2. Remove the "Clients can connect only after Meta approves Frank" gap in `docs/parity-gaps.md`.
