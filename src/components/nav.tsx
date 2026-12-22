"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { IconChart, IconClock, IconLevels, IconLogout, IconSun, IconTarget, IconWallet } from "./icons";
import styles from "./shell.module.css";

const LINKS = [
  { href: "/today", label: "Today", Icon: IconSun, tab: true },
  { href: "/plan", label: "Plan", Icon: IconLevels, tab: true },
  { href: "/money", label: "Money", Icon: IconWallet, tab: true },
  { href: "/dashboard", label: "Dashboard", Icon: IconChart, tab: true },
  { href: "/goals", label: "Goals", Icon: IconTarget, tab: true },
  { href: "/routine", label: "Timetable", Icon: IconClock, tab: false },
] as const;

export function RailNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={styles.railNav}>
      {LINKS.map(({ href, label, Icon }) => (
        <Link key={href} href={href} className={styles.railLink} aria-current={path.startsWith(href) ? "page" : undefined}>
          <Icon />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={styles.tabbar}>
      {LINKS.filter((l) => l.tab).map(({ href, label, Icon }) => (
        <Link key={href} href={href} className={styles.tab} aria-current={path.startsWith(href) ? "page" : undefined}>
          <Icon />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={compact ? "icon-btn" : `btn btn-ghost btn-sm ${styles.signOut}`}
      aria-label="Sign out"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await authClient.signOut();
          router.replace("/sign-in");
          router.refresh();
        })
      }
    >
      <IconLogout />
      {!compact && "Sign out"}
    </button>
  );
}
