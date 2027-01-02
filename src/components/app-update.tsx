"use client";

import { useEffect, useState } from "react";
import { IconDownload } from "./icons";
import styles from "./shell.module.css";

type Bridge = {
  version(): string;
  versionCode?: () => number;
  updateApp?: () => void;
};

/**
 * In the Android app only: when the site offers a newer app than the one installed, one button
 * updates it in place (same key, so the chosen apps and sign-in are kept).
 */
export function AppUpdate() {
  const [latest, setLatest] = useState<{ code: number; name: string } | null>(
    null,
  );
  const [bridge, setBridge] = useState<Bridge | null>(null);

  useEffect(() => {
    const b = (window as unknown as { MaAndroid?: Bridge }).MaAndroid;
    if (!b) return;
    // Version 1.0 has no versionCode(): it counts as 1.
    const installed = typeof b.versionCode === "function" ? b.versionCode() : 1;
    let gone = false;
    fetch("/download/version.json", { cache: "no-store" })
      .then((r) => r.json())
      .then((v: { versionCode: number; versionName: string }) => {
        if (!gone && v.versionCode > installed) {
          setBridge(b);
          setLatest({ code: v.versionCode, name: v.versionName });
        }
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);

  if (!latest || !bridge) return null;
  const canSelfUpdate = typeof bridge.updateApp === "function";
  return (
    <aside className={styles.update} aria-live="polite">
      <span>
        <b>Update ready</b> ma_app {latest.name} for Android
      </span>
      {canSelfUpdate ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => bridge.updateApp!()}
        >
          <IconDownload width={16} height={16} />
          Update
        </button>
      ) : (
        // Version 1.0 can't install by itself: plain http sends the link to the browser, which downloads it.
        <a
          className="btn btn-primary btn-sm"
          href={`http://${location.host}/download/ma_app.apk`}
        >
          <IconDownload width={16} height={16} />
          Update
        </a>
      )}
    </aside>
  );
}
