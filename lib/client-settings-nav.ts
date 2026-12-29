import type { SettingsSection } from "@/lib/settings-nav";

// Client Settings' menu (direct instruction): the same structure as
// Settings, for one client, each section with its supplied icon (so the
// menu folds to icons), opened from the rail's Client Settings icon.
// Staff see every page; a client's own people see their Knowledge only,
// read only.
export function clientSettingsSections(clientId: string, staff: boolean, name = "Client"): SettingsSection[] {
  const base = `/clients/${clientId}/settings`;
  const knowledge: SettingsSection = {
    key: "knowledge",
    label: "Knowledge",
    icon: "suitcase",
    // "Discovery" (direct instruction): what's been learnt about the client.
    pages: [
      // The client's Rules, above Discovery (decided directly, 13 Dec 2026).
      { href: `${base}/rules`, label: "Rules" },
      { href: `${base}/knowledge`, label: "Discovery" },
      // Each month's decided strategy, which drafting follows (phase78).
      { href: `${base}/strategy`, label: "Strategy" },
    ],
  };
  if (!staff) return [knowledge];
  return [
    {
      key: "client",
      // The client's own name, over Client Profile and Team (direct
      // instruction, 29 Dec 2026; were Profile, About and People).
      label: name,
      icon: "buildings",
      pages: [
        { href: `${base}/details`, label: "Client Profile" },
        { href: `${base}/people`, label: "Team" },
        // How Frank works for this client (phase70).
        { href: `${base}/preferences`, label: "Preferences" },
        // The agency's statuses, or its own (phase151).
        { href: `${base}/statuses`, label: "Statuses" },
      ],
    },
    knowledge,
    {
      key: "connections",
      label: "Connections",
      icon: "link",
      pages: [{ href: `${base}/instagram`, label: "Instagram" }],
    },
  ];
}

// The pages a client's own people may open.
export const clientOnlyPage = (pathname: string) => /\/settings\/(rules|knowledge|strategy)\/?$/.test(pathname);
