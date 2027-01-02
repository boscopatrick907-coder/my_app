"use client";

import { useState } from "react";
import {
  addPerson,
  deleteContact,
  deletePerson,
  logContact,
  updatePerson,
} from "@/app/people-actions";
import { IconPlus, IconX } from "@/components/icons";
import { formatDay, daysBetween } from "@/lib/dates";
import {
  CIRCLES,
  CONTACT_KINDS,
  KIND_LABEL,
  circleOf,
  daysToBirthday,
  nextContact,
} from "@/lib/people";
import { useSubmit } from "@/lib/use-submit";
import styles from "./people.module.css";
import type { ContactView, PersonView } from "./types";

const short = (d: string) =>
  formatDay(d, { weekday: "short", day: "numeric", month: "short" });
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const birthdayLabel = (b: string) =>
  `${Number(b.slice(3))} ${MONTHS[Number(b.slice(0, 2)) - 1]}`;

export function PeopleTab({
  today,
  people,
  contacts,
}: {
  today: string;
  people: PersonView[];
  contacts: ContactView[];
}) {
  const [adding, setAdding] = useState(people.length === 0);
  const due = people.filter((p) => {
    const n = nextContact(p, today);
    return n !== null && n <= today && p.lastContact !== today;
  });
  const order = CIRCLES.map((c) => c.id as string);
  due.sort((a, b) => order.indexOf(a.circle) - order.indexOf(b.circle));
  const soon = people
    .map((p) => ({ p, in: daysToBirthday(p.birthday, today) }))
    .filter(
      (x): x is { p: PersonView; in: number } => x.in !== null && x.in <= 7,
    )
    .sort((a, b) => a.in - b.in);
  const byId = new Map(people.map((p) => [p.id, p]));

  return (
    <div className={styles.tab}>
      {soon.length > 0 && (
        <ul className={styles.birthdays}>
          {soon.map(({ p, in: d }) => (
            <li key={p.id}>
              <b>{p.name}</b>: birthday{" "}
              {d === 0
                ? "today. Call, don't just text"
                : d === 1
                  ? "tomorrow"
                  : `in ${d} days (${birthdayLabel(p.birthday!)})`}
            </li>
          ))}
        </ul>
      )}

      {people.length === 0 ? (
        <section className={styles.empty}>
          <h2>Who matters to you?</h2>
          <p>
            Start with your family and the 3 to 5 friends you&apos;d call at 2
            in the morning. Add a mentor or two. The app tells you when
            it&apos;s been too long, and reminds you what to ask them about.
          </p>
        </section>
      ) : (
        <section className={styles.section} aria-labelledby="due-title">
          <div className={styles.sectionHead}>
            <h2 id="due-title">Get in touch</h2>
            <span className="num">
              {due.length ? `${due.length} due` : "Nobody waiting"}
            </span>
          </div>
          {due.length > 0 ? (
            <ul className={styles.people}>
              {due.map((p) => (
                <PersonRow key={p.id} p={p} today={today} contacts={contacts} />
              ))}
            </ul>
          ) : (
            <p className={styles.note}>
              You&apos;re in touch with everyone on time.
            </p>
          )}
        </section>
      )}

      {adding ? (
        <AddPerson
          onDone={() => setAdding(false)}
          canCancel={people.length > 0}
        />
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          <IconPlus /> Add someone
        </button>
      )}

      {CIRCLES.map((c) => {
        const list = people.filter(
          (p) => p.circle === c.id && !due.includes(p),
        );
        if (!list.length) return null;
        return (
          <section
            key={c.id}
            className={styles.section}
            aria-labelledby={`c-${c.id}`}
          >
            <div className={styles.sectionHead}>
              <h2 id={`c-${c.id}`}>{c.label}</h2>
              <span>
                {c.everyDays ? `Every ${c.everyDays} days` : "No reminder"}
              </span>
            </div>
            <ul className={styles.people}>
              {list.map((p) => (
                <PersonRow key={p.id} p={p} today={today} contacts={contacts} />
              ))}
            </ul>
          </section>
        );
      })}

      {contacts.length > 0 && (
        <details className={styles.more}>
          <summary>Recent conversations ({contacts.length})</summary>
          <ul className={styles.log}>
            {contacts.slice(0, 30).map((c) => (
              <ContactRow
                key={c.id}
                c={c}
                name={c.personId ? byId.get(c.personId)?.name : undefined}
              />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function status(p: PersonView, today: string) {
  const n = nextContact(p, today);
  if (p.lastContact === today) return { text: "Talked today", late: false };
  if (n === null)
    return {
      text: p.lastContact ? `Last: ${short(p.lastContact)}` : "No reminder",
      late: false,
    };
  if (!p.lastContact) return { text: "Not yet: say hello", late: true };
  if (n <= today) {
    const late = daysBetween(n, today);
    return {
      text: late
        ? `${late} day${late === 1 ? "" : "s"} late · last ${short(p.lastContact)}`
        : `Due today · last ${short(p.lastContact)}`,
      late: true,
    };
  }
  return { text: `Next ${short(n)}`, late: false };
}

function PersonRow({
  p,
  today,
  contacts,
}: {
  p: PersonView;
  today: string;
  contacts: ContactView[];
}) {
  const [mode, setMode] = useState<"none" | "talk" | "edit">("none");
  const st = status(p, today);
  return (
    <li data-late={st.late || undefined}>
      <div className={styles.personLine}>
        <button
          type="button"
          className={styles.personName}
          aria-expanded={mode === "edit"}
          onClick={() => setMode(mode === "edit" ? "none" : "edit")}
        >
          <b>{p.name}</b>
          <small>{st.text}</small>
          {p.askNext && <small className={styles.ask}>Ask: {p.askNext}</small>}
        </button>
        {mode !== "talk" && (
          <button
            type="button"
            className={`btn btn-sm ${st.late ? "btn-primary" : ""}`}
            onClick={() => setMode("talk")}
          >
            Talked
          </button>
        )}
      </div>
      {mode === "talk" && <TalkForm p={p} onDone={() => setMode("none")} />}
      {mode === "edit" && (
        <EditPerson
          p={p}
          contacts={contacts.filter((c) => c.personId === p.id)}
          onDone={() => setMode("none")}
        />
      )}
    </li>
  );
}

function TalkForm({ p, onDone }: { p: PersonView; onDone: () => void }) {
  const [kind, setKind] = useState<"call" | "message" | "met">("call");
  const save = useSubmit(onDone);
  return (
    <form
      className={styles.talk}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save.submit(() =>
          logContact({
            personId: p.id,
            kind,
            note: String(f.get("note") ?? ""),
            asked: f.get("asked") === "on",
          }),
        );
      }}
    >
      <span className={styles.seg} role="radiogroup" aria-label="How">
        {CONTACT_KINDS.map((k) => (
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
      </span>
      <label className="field">
        What about? (optional)
        <input
          className="input"
          name="note"
          maxLength={500}
          autoComplete="off"
        />
      </label>
      {p.askNext && (
        <label className={styles.check}>
          <input type="checkbox" name="asked" defaultChecked /> I asked:{" "}
          {p.askNext}
        </label>
      )}
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
      <div className={styles.rowActions}>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={save.pending}
        >
          Save
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function BirthdayFields({ value }: { value: string | null }) {
  return (
    <fieldset className={styles.birthday}>
      <legend>Birthday (optional)</legend>
      <select
        className="input"
        name="bday"
        defaultValue={value ? String(Number(value.slice(3))) : ""}
        aria-label="Day"
      >
        <option value="">Day</option>
        {Array.from({ length: 31 }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
      <select
        className="input"
        name="bmonth"
        defaultValue={value ? String(Number(value.slice(0, 2))) : ""}
        aria-label="Month"
      >
        <option value="">Month</option>
        {MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
    </fieldset>
  );
}

const readBirthday = (f: FormData) => {
  const d = Number(f.get("bday") || 0);
  const m = Number(f.get("bmonth") || 0);
  return d && m
    ? `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    : null;
};

function AddPerson({
  onDone,
  canCancel,
}: {
  onDone: () => void;
  canCancel: boolean;
}) {
  const [c, setC] = useState<string>("family");
  const save = useSubmit(onDone);
  return (
    <form
      className={`card ${styles.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save.submit(() =>
          addPerson({
            name: String(f.get("name") ?? ""),
            circle: c,
            birthday: readBirthday(f),
          }),
        );
      }}
    >
      <div className={styles.formRow}>
        <label className="field">
          Name
          <input
            className="input"
            name="name"
            required
            maxLength={80}
            autoComplete="off"
            placeholder="Maman, Paul, Ms Ngo…"
          />
        </label>
        <label className="field">
          Circle
          <select
            className="input"
            value={c}
            onChange={(e) => setC(e.target.value)}
          >
            {CIRCLES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={styles.note}>
        {circleOf(c).hint}.{" "}
        {circleOf(c).everyDays
          ? `Reminder every ${circleOf(c).everyDays} days: you can change it.`
          : ""}
      </p>
      <BirthdayFields value={null} />
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
      <div className={styles.rowActions}>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={save.pending}
        >
          Add
        </button>
        {canCancel && (
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function EditPerson({
  p,
  contacts,
  onDone,
}: {
  p: PersonView;
  contacts: ContactView[];
  onDone: () => void;
}) {
  const save = useSubmit(onDone);
  const del = useSubmit();
  return (
    <form
      className={styles.edit}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const every = String(f.get("every") ?? "").trim();
        save.submit(() =>
          updatePerson(p.id, {
            name: String(f.get("name") ?? ""),
            circle: String(f.get("circle")),
            everyDays: every ? Number(every) : null,
            birthday: readBirthday(f),
            notes: String(f.get("notes") ?? ""),
            askNext: String(f.get("ask") ?? ""),
          }),
        );
      }}
    >
      <label className="field">
        Ask or tell them next time
        <input
          className="input"
          name="ask"
          defaultValue={p.askNext}
          maxLength={300}
          autoComplete="off"
          placeholder="How did the exam go? Tell her about the new client"
        />
      </label>
      <label className="field">
        What&apos;s going on in their life
        <textarea
          className="input"
          name="notes"
          defaultValue={p.notes}
          maxLength={1000}
          rows={3}
        />
      </label>
      <div className={styles.formRow}>
        <label className="field">
          Name
          <input
            className="input"
            name="name"
            defaultValue={p.name}
            required
            maxLength={80}
            autoComplete="off"
          />
        </label>
        <label className="field">
          Circle
          <select className="input" name="circle" defaultValue={p.circle}>
            {CIRCLES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Remind me every (days)
          <input
            className="input"
            name="every"
            type="number"
            min={1}
            max={365}
            defaultValue={p.everyDays ?? ""}
            placeholder="No reminder"
          />
        </label>
      </div>
      <BirthdayFields value={p.birthday} />
      {contacts.length > 0 && (
        <p className={styles.note}>
          Last talks:{" "}
          {contacts
            .slice(0, 3)
            .map(
              (c) =>
                `${short(c.day)} (${KIND_LABEL[c.kind] ?? c.kind}${c.note ? `: ${c.note}` : ""})`,
            )
            .join(" · ")}
        </p>
      )}
      {(save.error || del.error) && (
        <p className="error" role="alert">
          {save.error || del.error}
        </p>
      )}
      <div className={styles.rowActions}>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={save.pending}
        >
          Save
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
          Close
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-danger"
          disabled={del.pending}
          onClick={() => {
            if (confirm(`Remove ${p.name} from your list?`))
              del.submit(() => deletePerson(p.id));
          }}
        >
          Remove
        </button>
      </div>
    </form>
  );
}

function ContactRow({ c, name }: { c: ContactView; name?: string }) {
  const del = useSubmit();
  return (
    <li>
      <span>
        <b>
          {short(c.day)}: {name ?? KIND_LABEL[c.kind] ?? c.kind}
        </b>
        <small>
          {[name && (KIND_LABEL[c.kind] ?? c.kind), c.note]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </span>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Delete the conversation of ${short(c.day)}`}
        disabled={del.pending}
        onClick={() => {
          if (confirm("Delete this conversation?"))
            del.submit(() => deleteContact(c.id));
        }}
      >
        <IconX />
      </button>
    </li>
  );
}
