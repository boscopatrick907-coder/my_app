import Link from "next/link";
import { Suspense } from "react";
import { RailNav, SignOutButton, TabBar } from "@/components/nav";
import { Mark } from "@/components/ndop";
import { AppUpdate } from "@/components/app-update";
import { InstallButton } from "@/components/pwa";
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
      <Mark />
      ma_app
    </Link>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={styles.shell}>
      <aside className={styles.rail}>
        <div className={`ndop-texture ${styles.railEdge}`} aria-hidden="true" />
        <Wordmark />
        <RailNav />
        <div className={styles.railFoot}>
          <Suspense fallback={<div className={styles.who}>&nbsp;</div>}>
            <Who />
          </Suspense>
          <InstallButton className={`btn btn-ghost btn-sm ${styles.signOut}`} />
          <SignOutButton />
        </div>
      </aside>
      <header className={styles.topbar}>
        <Wordmark />
        <InstallButton compact />
      </header>
      <main className={styles.main}>
        <div className={styles.inner}>
          <AppUpdate />
          {children}
        </div>
      </main>
      <TabBar />
    </div>
  );
}
