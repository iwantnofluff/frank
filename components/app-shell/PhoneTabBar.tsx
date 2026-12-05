"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ActivityIcon, BellIcon, ClientsIcon, SearchIcon } from "./icons";

// The phone's bar (decided directly, 5 Dec 2026), as a messaging app's:
// Clients (it was Home), Notifications, Activity and Search along the foot
// of the screen, the one you're on lit. Going to another closes an open
// Notifications or Search (reported directly: only its own tab did). Activity is the team's (a client has none); the
// bell and search leave the top bar for it (CSS, under 900px, the phone
// layout's width; a computer keeps its rail and top bar).
export function PhoneTabBar({
  team,
  unread,
  notifOpen,
  searchOpen,
  onNotifications,
  onSearch,
  onLeave,
}: {
  team: boolean;
  unread: number;
  notifOpen: boolean;
  searchOpen: boolean;
  onNotifications: () => void;
  onSearch: () => void;
  onLeave: () => void;
}) {
  const pathname = usePathname();
  const panel = notifOpen || searchOpen;
  const home = !panel && (pathname.startsWith("/dashboard") || pathname.startsWith("/clients") || pathname.startsWith("/projects") || pathname.startsWith("/creatives"));
  const activity = !panel && pathname.startsWith("/activity");
  return (
    <nav className="tabbar" aria-label="Phone">
      <Link href="/dashboard" className="tab" aria-current={home ? "page" : undefined} onClick={onLeave}>
        <ClientsIcon />
        <span>Clients</span>
      </Link>
      <button type="button" className="tab" aria-pressed={notifOpen} onClick={onNotifications}>
        <span className="tab-ic">
          <BellIcon />
          {unread > 0 && <span className="cnt">{unread > 99 ? "99+" : unread}</span>}
        </span>
        <span>Notifications</span>
      </button>
      {team && (
        <Link href="/activity" className="tab" aria-current={activity ? "page" : undefined} onClick={onLeave}>
          <ActivityIcon />
          <span>Activity</span>
        </Link>
      )}
      <button type="button" className="tab" aria-pressed={searchOpen} onClick={onSearch}>
        <SearchIcon />
        <span>Search</span>
      </button>
    </nav>
  );
}
