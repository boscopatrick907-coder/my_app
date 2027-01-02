"use client";

import { groomDone } from "@/app/body-actions";
import { useSubmit } from "@/lib/use-submit";
import styles from "./body.module.css";

/** Grooming that's due, on Today: one tap when it's done. */
export function GroomDue({
  day,
  due,
}: {
  day: string;
  due: { id: string; title: string }[];
}) {
  const act = useSubmit();
  return (
    <div className={styles.groomDue}>
      <span>Due today</span>
      <ul>
        {due.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={act.pending}
              onClick={() => act.submit(() => groomDone(g.id, day))}
            >
              {g.title}: done
            </button>
          </li>
        ))}
      </ul>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </div>
  );
}
