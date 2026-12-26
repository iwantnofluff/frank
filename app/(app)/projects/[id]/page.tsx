import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { healthSeed } from "@/lib/health-seed";
import { parseMonthParam } from "@/lib/post-filters";
import { ProjectPage } from "./ProjectPage";

const NO_HEALTH = Promise.resolve(null);

// A project's page. Its health is started here and not waited for: the page
// goes at once, and the score follows as soon as it's worked out.
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query, supabase, requestHeaders] = await Promise.all([params, searchParams, createClient(), headers()]);
  const month = typeof query.month === "string" ? parseMonthParam(query.month) : null;
  // Moving here within Frank, the browser works it out from what it has: the
  // page may be got ready well before it's opened, or kept after, when a
  // score sent with it would be old.
  const moving = requestHeaders.get("sec-fetch-dest") === "empty";
  // Vercel says which time zone the reader is in; on a computer, its own.
  return <ProjectPage id={id} health={moving ? NO_HEALTH : healthSeed(supabase, id, month, requestHeaders.get("x-vercel-ip-timezone"))} />;
}
