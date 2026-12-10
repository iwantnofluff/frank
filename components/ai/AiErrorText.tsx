"use client";

import Link from "next/link";

// Where the AI limit message (lib/ai/run-ai-task.ts) says to top up.
const PLACE = "Settings → AI Governance → Credit Usage";

// An AI feature's error, as it is, but for the limit message's way to top
// up (phase207), made a link that opens the Top Up window.
export function AiErrorText({ text }: { text: string }) {
  const at = text.indexOf(PLACE);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <Link href="/settings/ai/credit-usage?topup=1">{PLACE}</Link>
      {text.slice(at + PLACE.length)}
    </>
  );
}
