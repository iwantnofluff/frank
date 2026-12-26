import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next's dev-only indicator covers something in every corner: bottom-left
  // the account avatar, bottom-right the quick-add row's Save bar. Off —
  // compile and runtime errors still surface (per Next's own docs).
  devIndicators: false,
  // Local agency addresses (nofluff.frank.localhost:3000 — lib/tenant.ts)
  // talking to the dev server.
  allowedDevOrigins: ["frank.localhost", "*.frank.localhost"],
  // The test app (npm run test:local) builds into its own folder, so it
  // runs beside the dev server without either touching the other's files.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // A page already opened is kept for five minutes, so going back to it is
  // instant rather than a loading screen and a trip to the server. Pages
  // carry no data of their own (it's read and kept fresh by the hooks), bar
  // a post's first artwork, which SeedQueries treats as old.
  experimental: { staleTimes: { dynamic: 300, static: 300 } },
  // The sample client's artwork (lib/sample/seed.ts), read from disk by
  // the routes that make the sample: sign-up, Add and Reset in Preferences,
  // and getting it ready for the tour.
  outputFileTracingIncludes: {
    "/api/signup": ["./lib/sample/art/**/*"],
    "/api/sample/add": ["./lib/sample/art/**/*"],
    "/api/sample/ensure": ["./lib/sample/art/**/*"],
    "/api/sample/reset": ["./lib/sample/art/**/*"],
  },
};

export default nextConfig;
