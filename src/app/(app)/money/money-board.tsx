"use client";

import Link from "next/link";
import { useState } from "react";
import { addExpense, deleteExpense, setBudget } from "@/app/plan-actions";
import { IconChevron, IconX } from "@/components/icons";
import { formatDay } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import styles from "./money.module.css";

type Kind = "spent" | "received" | "saved";
type Row = {
  id: string;
  day: string;
  amount: number;
  note: string;
  kind: Kind;
};

const fcfa = (n: number) => `${n.toLocaleString("en-GB")} FCFA`;
const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: "spent", label: "Spent", hint: "Food, transport, data…" },
  {
    id: "received",
    label: "Received",
    hint: "Pocket money, a client, a gift…",
  },
  { id: "saved", label: "Saved", hint: "Put aside, out of reach" },
];

export function MoneyBoard(props: {
  today: string;
  month: string;
  monthLabel: string;
  prevMonth: string;
  nextMonth: string | null;
  isCurrent: boolean;
  budget: number | null;
  spent: number;
  received: number;
  saved: number;
  daysLogged: number;
  rows: Row[];
}) {
  const rate =
    props.received > 0
      ? Math.round((props.saved / props.received) * 100)
      : null;
  const days = [...new Set(props.rows.map((r) => r.day))];
  const del = useSubmit();
  return (
    <>
      <header className={styles.subHead}>
        <p>
          Note every franc. Save 10% of everything first. Cut one expense a
          week.
        </p>
        <nav className={styles.monthNav} aria-label="Month">
          <Link
            href={`/money?m=${props.prevMonth}#expenses`}
            className="icon-btn"
            aria-label="Previous month"
          >
            <IconChevron dir="left" />
          </Link>
          <b>{props.monthLabel}</b>
          {props.nextMonth ? (
            <Link
              href={`/money?m=${props.nextMonth}#expenses`}
              className="icon-btn"
              aria-label="Next month"
            >
              <IconChevron />
            </Link>
          ) : (
            <span className="icon-btn" aria-hidden="true" data-disabled>
              <IconChevron />
            </span>
          )}
        </nav>
      </header>

      <div className={styles.top}>
        <AddForm
          today={props.today}
          month={props.month}
          isCurrent={props.isCurrent}
        />

        <section
          className={styles.summary}
          aria-label={`${props.monthLabel} totals`}
        >
          <dl className={styles.kpis}>
            <div>
              <dt>Received</dt>
              <dd className="num">
                {props.received.toLocaleString("en-GB")}
                <small>FCFA</small>
              </dd>
            </div>
            <div>
              <dt>Spent</dt>
              <dd className="num">
                {props.spent.toLocaleString("en-GB")}
                <small>FCFA</small>
              </dd>
            </div>
            <div>
              <dt>Saved</dt>
              <dd className="num">
                {props.saved.toLocaleString("en-GB")}
                <small>FCFA</small>
              </dd>
            </div>
            <div>
              <dt>Saving rate</dt>
              <dd className="num">
                {rate === null ? "–" : `${rate}%`}
                <small data-ok={rate !== null && rate >= 10 ? "" : undefined}>
                  {rate === null
                    ? "Log money you receive"
                    : rate >= 10
                      ? "Target of 10% reached"
                      : "Target 10%"}
                </small>
              </dd>
            </div>
          </dl>
          <Budget budget={props.budget} spent={props.spent} />
          <p className={styles.logged}>
            Expenses noted on <b className="num">{props.daysLogged}</b> day
            {props.daysLogged === 1 ? "" : "s"} this month. Days with nothing
            spent count when you tick &ldquo;I spent nothing&rdquo; on Today.
          </p>
        </section>
      </div>

      <section className={styles.list} aria-labelledby="list-title">
        <h2 id="list-title">{props.monthLabel}</h2>
        {del.error && (
          <p className="error" role="alert">
            {del.error}
          </p>
        )}
        {days.length ? (
          days.map((d) => (
            <div key={d} className={styles.day}>
              <h3>
                {formatDay(d, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </h3>
              <ul>
                {props.rows
                  .filter((r) => r.day === d)
                  .map((r) => (
                    <li key={r.id} data-kind={r.kind}>
                      <span className={styles.kindTag}>
                        {KINDS.find((k) => k.id === r.kind)!.label}
                      </span>
                      <span className={styles.note}>{r.note || "No note"}</span>
                      <b className="num">
                        {r.kind === "spent" ? "−" : "+"}
                        {fcfa(r.amount)}
                      </b>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Delete ${r.note || "entry"}, ${fcfa(r.amount)}`}
                        onClick={() => del.submit(() => deleteExpense(r.id))}
                      >
                        <IconX />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))
        ) : (
          <p className={styles.empty}>
            Nothing noted for {props.monthLabel} yet. Add your first expense
            above, even 100 FCFA of bread.
          </p>
        )}
      </section>
    </>
  );
}

function AddForm({
  today,
  month,
  isCurrent,
}: {
  today: string;
  month: string;
  isCurrent: boolean;
}) {
  const [kind, setKind] = useState<Kind>("spent");
  const [key, setKey] = useState(0);
  const { pending, error, submit } = useSubmit(() => setKey((k) => k + 1));
  const defaultDay = isCurrent ? today : `${month}-01`;
  return (
    <form
      key={key}
      className={`card ${styles.add}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const amount = Number(String(f.get("amount")).replace(/[\s,.]/g, ""));
        submit(() =>
          addExpense({
            kind,
            amount,
            note: String(f.get("note")),
            day: String(f.get("day")),
          }),
        );
      }}
    >
      <h2>Add money in or out</h2>
      <div className={styles.seg} role="radiogroup" aria-label="Type">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => setKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>
      <div className={styles.addRow}>
        <label className="field">
          Amount
          <span className={styles.amount}>
            <input
              className="input"
              name="amount"
              inputMode="numeric"
              pattern="[0-9 ,.]*"
              required
              placeholder="500"
              autoComplete="off"
            />
            <span aria-hidden="true">FCFA</span>
          </span>
        </label>
        <label className="field">
          Day
          <input
            className="input"
            type="date"
            name="day"
            defaultValue={defaultDay}
            max={today}
            required
          />
        </label>
      </div>
      <label className="field">
        Note
        <input
          className="input"
          name="note"
          maxLength={120}
          placeholder={KINDS.find((k) => k.id === kind)!.hint}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending
          ? "Adding…"
          : `Add ${kind === "spent" ? "expense" : kind === "received" ? "money received" : "savings"}`}
      </button>
    </form>
  );
}

function Budget({ budget, spent }: { budget: number | null; spent: number }) {
  const [editing, setEditing] = useState(false);
  const { pending, error, submit } = useSubmit(() => setEditing(false));
  if (editing || budget === null) {
    return (
      <form
        className={styles.budgetForm}
        onSubmit={(e) => {
          e.preventDefault();
          const v = String(new FormData(e.currentTarget).get("budget")).replace(
            /[\s,.]/g,
            "",
          );
          submit(() => setBudget(v ? Number(v) : null));
        }}
      >
        <label className="field">
          Monthly spending budget
          <span className={styles.amount}>
            <input
              className="input"
              name="budget"
              inputMode="numeric"
              defaultValue={budget ?? ""}
              placeholder="30000"
              autoComplete="off"
            />
            <span aria-hidden="true">FCFA</span>
          </span>
        </label>
        <button type="submit" className="btn" disabled={pending}>
          {budget === null ? "Set budget" : "Save"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    );
  }
  const pct = Math.min(100, Math.round((spent / budget) * 100));
  const over = spent > budget;
  return (
    <div className={styles.budget}>
      <div className={styles.budgetHead}>
        <span>
          Budget <b className="num">{fcfa(budget)}</b>
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setEditing(true)}
        >
          Change
        </button>
      </div>
      <div
        className={styles.bar}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={spent}
        aria-label="Spent of budget"
        data-over={over || undefined}
      >
        <i style={{ width: `${pct}%` }} />
      </div>
      <p className={styles.budgetText} data-over={over || undefined}>
        {over
          ? `Over budget by ${fcfa(spent - budget)}`
          : `${fcfa(budget - spent)} left (${pct}% used)`}
      </p>
    </div>
  );
}
