import Link from "next/link";
import { Suspense } from "react";
import { RailNav, SignOutButton, TabBar } from "@/components/nav";
import styles from "@/components/shell.module.css";
import { getUser } from "@/lib/session";

async function Who() {
  const user = await getUser();
  return (
    <div className={styles.who}>
      <b>{user.name}</b>
      <span>{user.email}</span>
    </div>
  );
}

function Wordmark() {
  return (
    <Link href="/today" className={styles.wordmark} aria-label="ma_app, go to today">
      <i aria-hidden="true" />
      ma_app
    </Link>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={styles.shell}>
      <aside className={styles.rail}>
        <Wordmark />
        <RailNav />
        <div className={styles.railFoot}>
          <Suspense fallback={<div className={styles.who}>&nbsp;</div>}>
            <Who />
          </Suspense>
          <SignOutButton />
        </div>
      </aside>
      <header className={styles.topbar}>
        <Wordmark />
        <SignOutButton compact />
      </header>
      <main className={styles.main}>
        <div className={styles.inner}>{children}</div>
      </main>
      <TabBar />
    </div>
  );
}
