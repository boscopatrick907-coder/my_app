"use client";

import { useState } from "react";
import {
  addGroom,
  addItem,
  deleteGroom,
  deleteItem,
  groomDone,
  updateItem,
} from "@/app/body-actions";
import { IconPlus, IconX } from "@/components/icons";
import { CARE_ROUTINE } from "@/lib/body";
import { addDays, daysBetween, formatDay } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import styles from "./body.module.css";
import type { GroomView, ItemView } from "./types";

const short = (d: string) =>
  formatDay(d, { weekday: "short", day: "numeric", month: "short" });

export function CareTab({
  today,
  grooming,
  items,
}: {
  today: string;
  grooming: GroomView[];
  items: ItemView[];
}) {
  return (
    <div className={styles.tab}>
      <Grooming today={today} tasks={grooming} />
      <section className={styles.section} aria-labelledby="skin-title">
        <h2 id="skin-title">Skin care</h2>
        <p className={styles.note}>
          Two minutes, twice a day. Both routines are daily minimums on Today.
        </p>
        <div className={styles.routines}>
          {(["morning", "evening"] as const).map((t) => (
            <div key={t} className={styles.routine}>
              <h3>{t === "morning" ? "Morning" : "Evening"}</h3>
              <ol>
                {CARE_ROUTINE[t].map((s) => (
                  <li key={s.step}>
                    <b>{s.step}</b>
                    <small>{s.how}</small>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <ul className={styles.rules}>
          {CARE_ROUTINE.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
      <ItemList
        list="care"
        title="What you need"
        items={items}
        categories={["Skin", "Grooming"]}
      />
    </div>
  );
}

function Grooming({ today, tasks }: { today: string; tasks: GroomView[] }) {
  const [adding, setAdding] = useState(false);
  const add = useSubmit(() => setAdding(false));
  const next = (t: GroomView) =>
    t.lastDone ? addDays(t.lastDone, t.everyDays) : "9999-12-31";
  const sorted = [...tasks].sort((a, b) => next(a).localeCompare(next(b)));
  const due = sorted.filter((t) => next(t) <= today).length;
  const fresh = sorted.filter((t) => !t.lastDone).length;
  return (
    <section className={styles.section} aria-labelledby="groom-title">
      <div className={styles.sectionHead}>
        <h2 id="groom-title">Grooming</h2>
        <span className="num">
          {due ? `${due} due` : fresh === tasks.length ? "" : "All done"}
        </span>
      </div>
      {fresh > 0 && (
        <p className={styles.note}>
          Tap Done the next time you do each one: from then on the app tells you
          when it&apos;s due again.
        </p>
      )}
      <ul className={styles.groom}>
        {sorted.map((t) => (
          <GroomRow key={t.id} t={t} today={today} next={next(t)} />
        ))}
      </ul>
      {adding ? (
        <form
          className={styles.inlineForm}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            add.submit(() =>
              addGroom({
                title: String(f.get("title") ?? ""),
                everyDays: Number(f.get("every") || 7),
              }),
            );
          }}
        >
          <label className="field">
            What
            <input
              className="input"
              name="title"
              required
              maxLength={80}
              autoComplete="off"
            />
          </label>
          <label className="field">
            Every (days)
            <input
              className="input"
              name="every"
              type="number"
              min={1}
              max={365}
              defaultValue={7}
            />
          </label>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={add.pending}
          >
            Add
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setAdding(false)}
          >
            Cancel
          </button>
          {add.error && (
            <p className="error" role="alert">
              {add.error}
            </p>
          )}
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          <IconPlus /> Add something to keep up
        </button>
      )}
    </section>
  );
}

function GroomRow({
  t,
  today,
  next,
}: {
  t: GroomView;
  today: string;
  next: string;
}) {
  const act = useSubmit();
  const isDue = next <= today;
  const late = isDue && t.lastDone ? daysBetween(next, today) : 0;
  return (
    <li data-due={isDue || undefined}>
      <span className={styles.groomText}>
        <b>{t.title}</b>
        <small>
          Every {t.everyDays === 1 ? "day" : `${t.everyDays} days`} ·{" "}
          {!t.lastDone
            ? "Tap Done next time you do it"
            : isDue
              ? late
                ? `${late} day${late === 1 ? "" : "s"} late`
                : "Due today"
              : `Next ${short(next)}`}
        </small>
      </span>
      <button
        type="button"
        className={`btn btn-sm ${isDue ? "btn-primary" : ""}`}
        disabled={act.pending || t.lastDone === today}
        onClick={() => act.submit(() => groomDone(t.id))}
      >
        {t.lastDone === today ? "Done today" : "Done"}
      </button>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Remove ${t.title}`}
        disabled={act.pending}
        onClick={() => {
          if (confirm(`Remove ${t.title}?`))
            act.submit(() => deleteGroom(t.id));
        }}
      >
        <IconX />
      </button>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </li>
  );
}

/** A checklist of things to have: wardrobe pieces or care products. */
export function ItemList({
  list,
  title,
  items,
  categories,
}: {
  list: "wardrobe" | "care";
  title: string;
  items: ItemView[];
  categories: string[];
}) {
  const mine = items.filter((i) => i.list === list);
  const cats = [
    ...new Set([...categories, ...mine.map((i) => i.category)]),
  ].filter((c) => mine.some((i) => i.category === c));
  const need = mine.filter((i) => i.status === "need");
  const toBuy = need.reduce((s, i) => s + (i.priceFcfa ?? 0), 0);
  const unchecked = mine.filter((i) => i.status === "check").length;
  const [adding, setAdding] = useState(false);
  const add = useSubmit(() => setAdding(false));
  return (
    <section className={styles.section} aria-labelledby={`${list}-title`}>
      <div className={styles.sectionHead}>
        <h2 id={`${list}-title`}>{title}</h2>
        <span className="num">
          {mine.length - need.length - unchecked} have · {need.length} to get
          {toBuy ? ` · ${toBuy.toLocaleString("fr-FR")} FCFA` : ""}
        </span>
      </div>
      {unchecked > 0 && (
        <p className={styles.note}>
          Go through the list once: mark what you have and what you need.
        </p>
      )}
      {cats.map((c) => (
        <div key={c} className={styles.itemGroup}>
          <h3 className={styles.sub}>{c}</h3>
          <ul className={styles.items}>
            {mine
              .filter((i) => i.category === c)
              .map((i) => (
                <ItemRow key={i.id} i={i} />
              ))}
          </ul>
        </div>
      ))}
      {adding ? (
        <form
          className={styles.inlineForm}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            add.submit(() =>
              addItem({
                list,
                category: String(f.get("category") ?? ""),
                name: String(f.get("name") ?? ""),
              }),
            );
          }}
        >
          <label className="field">
            What
            <input
              className="input"
              name="name"
              required
              maxLength={120}
              autoComplete="off"
            />
          </label>
          <label className="field">
            Group
            <select
              className="input"
              name="category"
              defaultValue={cats[0] ?? categories[0]}
            >
              {[...new Set([...categories, ...cats])].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={add.pending}
          >
            Add
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setAdding(false)}
          >
            Cancel
          </button>
          {add.error && (
            <p className="error" role="alert">
              {add.error}
            </p>
          )}
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          <IconPlus /> Add to the list
        </button>
      )}
    </section>
  );
}

function ItemRow({ i }: { i: ItemView }) {
  const act = useSubmit();
  const [price, setPrice] = useState(i.priceFcfa ? String(i.priceFcfa) : "");
  return (
    <li data-status={i.status}>
      <span className={styles.itemName}>{i.name}</span>
      <span
        className={styles.itemSeg}
        role="radiogroup"
        aria-label={`${i.name}: have or need`}
      >
        {[
          { id: "have", label: "Have" },
          { id: "need", label: "Need" },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={i.status === s.id}
            disabled={act.pending}
            onClick={() => act.submit(() => updateItem(i.id, { status: s.id }))}
          >
            {s.label}
          </button>
        ))}
      </span>
      {i.status === "need" && (
        <label className={styles.price}>
          <span className="sr-only">Price of {i.name} in FCFA</span>
          <input
            className="input"
            inputMode="numeric"
            pattern="[0-9 ]*"
            placeholder="Price FCFA"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            onBlur={() => {
              const v = price.replace(/\s/g, "");
              const n = v ? Number(v) : null;
              if (n !== i.priceFcfa && (n === null || Number.isFinite(n)))
                act.submit(() => updateItem(i.id, { priceFcfa: n }));
            }}
          />
        </label>
      )}
      <button
        type="button"
        className="icon-btn"
        aria-label={`Remove ${i.name}`}
        disabled={act.pending}
        onClick={() => {
          if (confirm(`Remove ${i.name}?`)) act.submit(() => deleteItem(i.id));
        }}
      >
        <IconX />
      </button>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </li>
  );
}
