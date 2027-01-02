"use client";

import { useEffect, useId, useState } from "react";
import styles from "./tabs.module.css";

export type Tab = {
  id: string;
  label: string;
  count?: string;
  content: React.ReactNode;
};

/**
 * One screen, a few short views. The open tab follows the URL hash (#journal), so links can open a
 * tab, and the choice survives going back. Only the open tab is rendered.
 */
export function Tabs({
  tabs,
  initial,
  label,
}: {
  tabs: Tab[];
  initial?: string;
  label: string;
}) {
  const base = useId();
  const [open, setOpen] = useState(initial ?? tabs[0].id);
  const ids = tabs.map((t) => t.id).join(" ");
  useEffect(() => {
    const fromHash = () => {
      const h = location.hash.slice(1);
      if (ids.split(" ").includes(h)) setOpen(h);
    };
    fromHash();
    addEventListener("hashchange", fromHash);
    return () => removeEventListener("hashchange", fromHash);
  }, [ids]);
  const choose = (id: string) => {
    setOpen(id);
    history.replaceState(null, "", `#${id}`);
  };
  const current = tabs.find((t) => t.id === open) ?? tabs[0];
  return (
    <div className={styles.wrap}>
      <div className={styles.bar} role="tablist" aria-label={label}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`${base}-${t.id}`}
            aria-selected={t.id === current.id}
            aria-controls={`${base}-panel`}
            tabIndex={t.id === current.id ? 0 : -1}
            className={styles.tab}
            onClick={() => choose(t.id)}
            onKeyDown={(e) => {
              const d =
                e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              const next = tabs[(i + d + tabs.length) % tabs.length];
              choose(next.id);
              document.getElementById(`${base}-${next.id}`)?.focus();
            }}
          >
            {t.label}
            {t.count && (
              <span className={`num ${styles.count}`}>{t.count}</span>
            )}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-${current.id}`}
        className={styles.panel}
      >
        {current.content}
      </div>
    </div>
  );
}
