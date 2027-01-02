"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import {
  IconBookOpen,
  IconChart,
  IconPeople,
  IconRun,
  IconClock,
  IconCode,
  IconLevels,
  IconLogout,
  IconMore,
  IconSun,
  IconTarget,
  IconWallet,
} from "./icons";
import styles from "./shell.module.css";

const LINKS = [
  { href: "/today", label: "Today", Icon: IconSun },
  { href: "/plan", label: "Plan", Icon: IconLevels },
  { href: "/mission", label: "Mission", Icon: IconCode },
  { href: "/money", label: "Money", Icon: IconWallet },
  { href: "/mind", label: "Mind", Icon: IconBookOpen },
  { href: "/body", label: "Body", Icon: IconRun },
  { href: "/people", label: "People", Icon: IconPeople },
  { href: "/dashboard", label: "Dashboard", Icon: IconChart },
  { href: "/goals", label: "Goals", Icon: IconTarget },
  { href: "/routine", label: "Timetable", Icon: IconClock },
] as const;

export function RailNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={styles.railNav}>
      {LINKS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          className={styles.railLink}
          aria-current={path.startsWith(href) ? "page" : undefined}
        >
          <Icon />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Phone tabs: the four daily screens, then More for reading, stats, goals, timetable and settings. */
const TABS = [
  { href: "/today", label: "Today", Icon: IconSun, match: ["/today"] },
  { href: "/plan", label: "Plan", Icon: IconLevels, match: ["/plan"] },
  { href: "/money", label: "Money", Icon: IconWallet, match: ["/money"] },
  { href: "/mission", label: "Mission", Icon: IconCode, match: ["/mission"] },
  {
    href: "/more",
    label: "More",
    Icon: IconMore,
    match: [
      "/more",
      "/goals",
      "/routine",
      "/dashboard",
      "/focus",
      "/mind",
      "/body",
      "/people",
    ],
  },
] as const;

export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className={styles.tabbar}>
      {TABS.map(({ href, label, Icon, match }) => (
        <Link
          key={href}
          href={href}
          className={styles.tab}
          aria-current={
            match.some((m) => path.startsWith(m)) ? "page" : undefined
          }
        >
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
      className={
        compact ? "icon-btn" : `btn btn-ghost btn-sm ${styles.signOut}`
      }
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
