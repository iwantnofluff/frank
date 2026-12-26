"use client";

import { lazyWindow } from "@/components/ui/lazyWindow";

// On every page, but nothing shows until asked for, and both carry Help's
// articles: fetched as soon as the page has started, not with it.
export const HelpPanel = lazyWindow(() => import("./HelpPanel").then((m) => m.HelpPanel));
export const FrankTour = lazyWindow(() => import("./FrankTour").then((m) => m.FrankTour));
