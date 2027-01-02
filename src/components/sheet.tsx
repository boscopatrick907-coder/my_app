"use client";

import { useEffect, useRef } from "react";
import { IconX } from "./icons";
import styles from "./sheet.module.css";

/**
 * A modal dialog (a bottom sheet on phones). Rendered only while open so its
 * form state starts fresh each time.
 */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className={styles.inner}>
        <header className={styles.head}>
          <h2 id="sheet-title" className="display">
            {title}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close"
            onClick={onClose}
          >
            <IconX />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function SheetActions({ children }: { children: React.ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}
