"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SettingsNav } from "@/components/settings/SettingsNav";
import { clientOnlyPage, clientSettingsSections } from "@/lib/client-settings-nav";
import { SettingsMain } from "@/components/settings/SettingsMain";
import { SettingsClose } from "@/components/settings/SettingsClose";
import { useClientDetail } from "@/hooks/use-client";
import { useStarted } from "@/hooks/use-started";

// Client Settings' frame. Whether this is the team is decided on the server
// (layout.tsx); moving between its pages here keeps a client's own people
// to the pages they may open. The page itself waits until the browser has
// started (useStarted): the bars may already hold the client and agency the
// server drew without, and React would draw the page a second time.
export function ClientSettingsShell({
  id,
  isStaff,
  children,
}: {
  id: string;
  isStaff: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const started = useStarted();
  const { data: client } = useClientDetail(id);
  const allowed = isStaff || clientOnlyPage(pathname);

  useEffect(() => {
    if (!allowed) router.replace(`/clients/${id}/settings/knowledge`);
  }, [allowed, id, router]);

  if (!allowed) return null;

  return (
    <div className="setwrap">
      <SettingsNav pathname={pathname} sections={clientSettingsSections(id, isStaff, (started && client?.name) || "\u00a0")} label="Client Settings sections" />
      <div className="review-sep" aria-hidden="true" />
      <SettingsMain>{started && children}</SettingsMain>
      <SettingsClose fallback={`/clients/${id}`} label="Close Client Settings" />
    </div>
  );
}
