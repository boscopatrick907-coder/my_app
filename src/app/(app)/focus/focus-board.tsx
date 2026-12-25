"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { IconDownload } from "@/components/icons";
import { describeDays, formatTime } from "@/lib/dates";
import styles from "./focus.module.css";

/** window.MaAndroid, injected by the ma_app Android app. Absent in a browser. */
type Bridge = {
  version(): string;
  status(): string;
  apps(): string;
  setBlocked(json: string): void;
  startFocus(minutes: number): void;
  sync(): void;
  openUsageAccess?: () => void;
  openOverlaySettings?: () => void;
  openAppInfo(): void;
};
type Status = {
  enabled: boolean;
  usageAccess?: boolean;
  overlay?: boolean;
  blockedCount: number;
  blocks: { title: string; days: number; startMin: number; endMin: number }[];
  lastSync: number;
  activeTitle: string | null;
  activeUntil: number | null;
};
type App = { pkg: string; label: string; icon: string; blocked: boolean };

declare global {
  interface Window {
    MaAndroid?: Bridge;
    maFocusRefresh?: () => void;
    maFocusSynced?: (ok: boolean) => void;
  }
}

/** The usual time sinks, offered first when they are installed. */
const SUGGESTED = [
  "com.zhiliaoapp.musically", "com.ss.android.ugc.trill", "com.ss.android.ugc.aweme", "com.instagram.android",
  "com.facebook.katana", "com.facebook.lite", "com.google.android.youtube", "com.snapchat.android",
  "com.twitter.android", "com.netflix.mediaclient", "com.reddit.frontpage", "com.pinterest",
  "com.instagram.barcelona", "com.supercell.clashofclans", "com.dts.freefireth", "com.tencent.ig",
];

const APK = "/download/ma_app.apk";

const noop = () => () => {};
function useBridge(): Bridge | null | undefined {
  // undefined while rendering on the server, null in a browser, the bridge in the Android app.
  return useSyncExternalStore(noop, () => window.MaAndroid ?? null, () => undefined);
}

export function FocusBoard() {
  const bridge = useBridge();
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className="display">Focus</h1>
        <p>During your focus blocks, the apps you choose won&rsquo;t open. You can still get in after a 30-second wait, for 5 minutes.</p>
      </header>
      {bridge === undefined ? null : bridge ? <OnPhone bridge={bridge} /> : <GetTheApp />}
    </div>
  );
}

function GetTheApp() {
  return (
    <>
      <section className={styles.cloth}>
        <span className={`ndop-texture ${styles.tex}`} aria-hidden="true" />
        <h2>Blocking needs the Android app</h2>
        <p>A website can&rsquo;t stop other apps from opening. The ma_app Android app can: same screens, same account, plus the blocker.</p>
        <a className={`btn ${styles.light}`} href={APK} download>
          <IconDownload width={18} height={18} />
          Download the Android app
        </a>
        <small>Android 8 or newer. Under 100 KB.</small>
      </section>
      <section className="card">
        <ol className={styles.steps}>
          <li>
            <b>Download and open the file.</b> Chrome may ask to allow installs from this source: allow it once.
          </li>
          <li>
            <b>Tap Install.</b> If Play Protect warns about an unknown app, tap <i>More details</i>, then <i>Install anyway</i>. It warns because the app isn&rsquo;t from the Play Store.
          </li>
          <li>
            <b>Open ma_app and sign in</b> with the same email and password.
          </li>
          <li>
            <b>Go to More, then Focus,</b> switch on the blocker and choose your apps.
          </li>
          <li>
            You can then remove the old ma_app icon (the web version) from your home screen.
          </li>
        </ol>
      </section>
    </>
  );
}

function OnPhone({ bridge }: { bridge: Bridge }) {
  const read = useCallback((): Status => JSON.parse(bridge.status()), [bridge]);
  const [status, setStatus] = useState<Status>(read);
  const [apps, setApps] = useState<App[] | null>(null);
  const [query, setQuery] = useState("");
  const [syncNote, setSyncNote] = useState<string | null>(null);

  useEffect(() => {
    window.maFocusRefresh = () => setStatus(read());
    window.maFocusSynced = (ok) => {
      setStatus(read());
      setSyncNote(ok ? "Focus blocks copied from your timetable." : "No connection: using the last copy of your focus blocks.");
    };
    bridge.sync();
    // Listing apps with their icons takes a moment; let the page paint first.
    const t = setTimeout(() => setApps(JSON.parse(bridge.apps())), 50);
    const tick = setInterval(() => setStatus(read()), 30_000);
    return () => {
      clearTimeout(t);
      clearInterval(tick);
      delete window.maFocusRefresh;
      delete window.maFocusSynced;
    };
  }, [bridge, read]);

  const toggle = (pkg: string) => {
    if (!apps) return;
    const next = apps.map((a) => (a.pkg === pkg ? { ...a, blocked: !a.blocked } : a));
    setApps(next);
    bridge.setBlocked(JSON.stringify(next.filter((a) => a.blocked).map((a) => a.pkg)));
    setStatus(read());
  };

  const [suggested, rest] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (apps ?? []).filter((a) => !q || a.label.toLowerCase().includes(q));
    const s = list.filter((a) => SUGGESTED.includes(a.pkg));
    return [s, list.filter((a) => !SUGGESTED.includes(a.pkg))];
  }, [apps, query]);

  const until = status.activeUntil ? new Date(status.activeUntil) : null;

  return (
    <>
      <section className={styles.cloth} aria-live="polite">
        <span className={`ndop-texture ${styles.tex}`} aria-hidden="true" />
        {status.activeTitle && until ? (
          <>
            <p className={styles.kicker}>Focus is on</p>
            <h2>
              {status.activeTitle} until {formatTime(until.getHours() * 60 + until.getMinutes())}
            </h2>
            <p>
              {status.blockedCount === 0
                ? "No apps chosen yet, so nothing is blocked. Choose them below."
                : `${status.blockedCount} ${status.blockedCount === 1 ? "app is" : "apps are"} blocked right now.`}
            </p>
          </>
        ) : (
          <>
            <p className={styles.kicker}>No focus block right now</p>
            <h2>Start one now</h2>
            <p>Blocks your chosen apps from this minute. It can&rsquo;t be stopped early.</p>
          </>
        )}
        <div className={styles.now}>
          {[25, 50, 90].map((m) => (
            <button key={m} type="button" className={`btn ${styles.light}`} onClick={() => { bridge.startFocus(m); setStatus(read()); }}>
              {m} min
            </button>
          ))}
        </div>
      </section>

      {!status.enabled && (
        <section className={`card ${styles.setup}`}>
          <h2>Switch on the blocker</h2>
          <p>Android asks you to allow two things, once each. Tap a step, find <b>ma_app</b>, switch it on, then come back.</p>
          <ol className={styles.perms}>
            <li data-done={status.usageAccess || undefined}>
              <span>
                <b>Usage access</b>
                <small>Lets ma_app see which app is open during focus time.</small>
              </span>
              {status.usageAccess ? (
                <em>On</em>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => bridge.openUsageAccess?.()}>
                  Allow
                </button>
              )}
            </li>
            <li data-done={status.overlay || undefined}>
              <span>
                <b>Display over other apps</b>
                <small>Lets the focus screen open on top of a blocked app.</small>
              </span>
              {status.overlay ? (
                <em>On</em>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => bridge.openOverlaySettings?.()}>
                  Allow
                </button>
              )}
            </li>
          </ol>
          <details className={styles.grey}>
            <summary>The switch is grey (&ldquo;restricted setting&rdquo;)</summary>
            <p>
              Android locks these switches for apps installed from a file. Open <b>App info</b>, tap <b>⋮</b> at the top right, then <b>Allow restricted settings</b> and confirm with your PIN or fingerprint. Then tap <b>Allow</b> again here.
            </p>
            <button type="button" className="btn" onClick={() => bridge.openAppInfo()}>
              Open App info
            </button>
          </details>
        </section>
      )}

      {status.enabled && (
        <details className={`card ${styles.help}`}>
          <summary>Blocker stops working after a while?</summary>
          <p>
            Some phones (Tecno, Infinix, itel, Xiaomi) close apps to save battery. Open <b>App info</b>, then <b>Battery</b>, and choose <b>Unrestricted</b> (or <b>No restrictions</b>). The notification &ldquo;Focus guard is on&rdquo; shows it is running.
          </p>
          <button type="button" className="btn" onClick={() => bridge.openAppInfo()}>
            Open App info
          </button>
        </details>
      )}

      <section className={`card ${styles.blocks}`}>
        <div className={styles.cardHead}>
          <h2>Focus blocks</h2>
          <Link href="/routine" className="btn btn-sm">
            Change
          </Link>
        </div>
        {status.blocks.length === 0 ? (
          <p className={styles.muted}>None yet. In your timetable, open a block and tick <b>Focus time</b>.</p>
        ) : (
          <ul>
            {status.blocks.map((b, i) => (
              <li key={i}>
                <span className="num">
                  {formatTime(b.startMin)} to {formatTime(b.endMin)}
                </span>
                <b>{b.title}</b>
                <small>{describeDays(b.days)}</small>
              </li>
            ))}
          </ul>
        )}
        {syncNote && <p className={styles.muted}>{syncNote}</p>}
      </section>

      <section className={`card ${styles.apps}`}>
        <div className={styles.cardHead}>
          <h2>Apps to block</h2>
          <span className={styles.muted}>{status.blockedCount} chosen</span>
        </div>
        <input
          className="input"
          type="search"
          placeholder="Search your apps"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search your apps"
        />
        {apps === null ? (
          <p className={styles.muted}>Reading your apps…</p>
        ) : (
          <>
            {suggested.length > 0 && <AppList title="Usual time sinks" apps={suggested} onToggle={toggle} />}
            <AppList title={suggested.length > 0 ? "All your apps" : undefined} apps={rest} onToggle={toggle} />
          </>
        )}
      </section>
    </>
  );
}

function AppList({ title, apps, onToggle }: { title?: string; apps: App[]; onToggle: (pkg: string) => void }) {
  return (
    <div>
      {title && <h3 className={styles.listTitle}>{title}</h3>}
      <ul className={styles.appList}>
        {apps.map((a) => (
          <li key={a.pkg}>
            <label>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.icon} alt="" width={36} height={36} />
              <span>{a.label}</span>
              <input type="checkbox" checked={a.blocked} onChange={() => onToggle(a.pkg)} />
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
