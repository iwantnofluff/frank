"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import { isComputerOnly } from "@/lib/computer-only";

// A link in a sentence to a page made for a computer (lib/computer-only.ts):
// on a phone, just its words (decided directly, 6 Dec 2026: no link that
// only says to open it on a computer), so the sentence still reads.
export function ComputerLink({ href, children, className, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const phone = usePhoneScreen();
  if (phone && isComputerOnly(href)) return <span className={className}>{children}</span>;
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}
