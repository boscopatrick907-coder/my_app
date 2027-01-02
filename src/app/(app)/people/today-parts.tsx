"use client";

import Link from "next/link";
import { useState } from "react";
import { logContact, metSomeone } from "@/app/people-actions";
import { useSubmit } from "@/lib/use-submit";
import styles from "./people.module.css";

/** On Today: the people you're due to call, one tap when it's done. */
export function ContactDue({ due }: { due: { id: string; name: string }[] }) {
  const act = useSubmit();
  return (
    <span className={styles.todayBox}>
      <ul>
        {due.slice(0, 3).map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={act.pending}
              onClick={() =>
                act.submit(() => logContact({ personId: p.id, kind: "talk" }))
              }
            >
              {p.name}: talked
            </button>
          </li>
        ))}
        {due.length > 3 && (
          <li>
            <Link href="/people" className="btn btn-sm btn-ghost">
              +{due.length - 3} more
            </Link>
          </li>
        )}
      </ul>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </span>
  );
}

/** On Today: log a conversation with someone new in one line. */
export function MetMini() {
  const [k, setK] = useState(0);
  const save = useSubmit(() => setK((x) => x + 1));
  return (
    <span className={styles.todayBox}>
      <form
        key={k}
        className={styles.metMini}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          save.submit(() =>
            metSomeone({
              name: "",
              note: String(f.get("note") ?? ""),
              keep: false,
            }),
          );
        }}
      >
        <label className="sr-only" htmlFor="met-note">
          Who, and what you talked about
        </label>
        <input
          id="met-note"
          className="input"
          name="note"
          maxLength={500}
          autoComplete="off"
          placeholder="Who, and what about"
          required
        />
        <button
          type="submit"
          className="btn btn-sm btn-primary"
          disabled={save.pending}
        >
          Save
        </button>
      </form>
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
    </span>
  );
}

export function BirthdayNotice({
  birthdays,
}: {
  birthdays: { id: string; name: string; in: number }[];
}) {
  return (
    <div className={styles.notice}>
      {birthdays.map((b) => (
        <span key={b.id}>
          {b.name}&apos;s birthday is{" "}
          {b.in === 0 ? "today: call, don't just text" : "tomorrow"}.
        </span>
      ))}
      <Link href="/people">Open People</Link>
    </div>
  );
}
