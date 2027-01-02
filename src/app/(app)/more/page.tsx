import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  IconBook,
  IconBookOpen,
  IconChart,
  IconChevron,
  IconClock,
  IconFocus,
  IconPeople,
  IconRun,
  IconTarget,
  IconWallet,
} from "@/components/icons";
import { SignOutButton } from "@/components/nav";
import { Mark } from "@/components/ndop";
import { InstallButton } from "@/components/pwa";
import { getUser } from "@/lib/session";
import styles from "./more.module.css";

export const metadata: Metadata = { title: "More" };

const LINKS = [
  {
    href: "/mind",
    label: "Mind",
    hint: "Your books, tonight's pages, notes and practice",
    Icon: IconBookOpen,
  },
  {
    href: "/body",
    label: "Body",
    hint: "Today's workout, the weekly run, skin care and clothes",
    Icon: IconRun,
  },
  {
    href: "/people",
    label: "People",
    hint: "Who to call, someone new each day, the weekly confidence challenge",
    Icon: IconPeople,
  },
  {
    href: "/dashboard",
    label: "Stats",
    hint: "Streaks and progress across the plan",
    Icon: IconChart,
  },
  {
    href: "/focus",
    label: "Focus",
    hint: "Block distracting apps during focus time",
    Icon: IconFocus,
  },
  {
    href: "/goals",
    label: "Goals",
    hint: "What you're working towards",
    Icon: IconTarget,
  },
  {
    href: "/routine",
    label: "Timetable",
    hint: "Change your blocks and times",
    Icon: IconClock,
  },
  {
    href: "/plan/review",
    label: "Weekly review",
    hint: "Score the week every Sunday",
    Icon: IconBook,
  },
  {
    href: "/money",
    label: "Money",
    hint: "Clients, the startup, expenses",
    Icon: IconWallet,
  },
] as const;

export default function MorePage() {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className="display">More</h1>
      </header>
      <nav aria-label="More" className={`card ${styles.list}`}>
        {LINKS.map(({ href, label, hint, Icon }) => (
          <Link key={href} href={href} className={styles.row}>
            <span className={styles.icon}>
              <Icon />
            </span>
            <span className={styles.text}>
              <b>{label}</b>
              <small>{hint}</small>
            </span>
            <IconChevron className={styles.chev} />
          </Link>
        ))}
      </nav>
      <section className={`card ${styles.account}`}>
        <Mark size={36} />
        <Suspense fallback={<div className={styles.who}>&nbsp;</div>}>
          <Who />
        </Suspense>
      </section>
      <div className={styles.actions}>
        <InstallButton />
        <SignOutButton />
      </div>
    </div>
  );
}

async function Who() {
  const user = await getUser();
  return (
    <div className={styles.who}>
      <b>{user.name}</b>
      <span>{user.email}</span>
    </div>
  );
}
