"use client";

import { useMemo, useRef, useState } from "react";
import {
  addLeads,
  deleteLead,
  depositReceived,
  markEmailSent,
  saveLead,
  saveOffer,
  setLeadStage,
} from "@/app/business-actions";
import { IconPlus } from "@/components/icons";
import {
  CONTACT_RULES,
  FCFA_PER_EUR,
  NEW_CONTACTS_PER_WEEK,
  STAGES,
  TEMPLATE_LABELS,
  breaksRules,
  fillTemplate,
  templateFor,
  type Offer,
  type TemplateId,
} from "@/lib/business";
import { formatDay, weekStart } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import styles from "./business.module.css";
import { copyText } from "./copy";

export type Lead = {
  id: string;
  name: string;
  city: string;
  country: string;
  reach: string;
  stage: string;
  contact: string;
  valueEur: number | null;
  monthly: boolean;
  contactedOn: string | null;
  followUps: number;
  nextFollowUp: string | null;
  wonOn: string | null;
  depositOn: string | null;
  note: string;
};

const short = (d: string) => formatDay(d, { day: "numeric", month: "short" });
const CLOSED = ["won", "delivered", "lost"];

export function ClientsTab({
  today,
  offer,
  leads,
  spentThisMonth,
}: {
  today: string;
  offer: Offer;
  leads: Lead[];
  spentThisMonth: number;
}) {
  const week = weekStart(today);
  const contactedThisWeek = leads.filter(
    (l) => l.contactedOn && l.contactedOn >= week,
  ).length;
  const due = leads.filter(
    (l) =>
      l.contact === "ok" &&
      l.stage === "contacted" &&
      l.nextFollowUp &&
      l.nextFollowUp <= today,
  );
  const next = leads
    .filter((l) => l.stage === "new" && l.contact === "ok")
    .slice(0, 8);
  const everContacted = leads.filter((l) => l.contactedOn).length;
  const replied = leads.filter((l) =>
    ["replied", "call", "proposal", "won", "delivered"].includes(l.stage),
  ).length;
  const won = leads.filter((l) => l.stage === "won" || l.stage === "delivered");
  const wonEur = won.reduce((s, l) => s + (l.valueEur ?? 0), 0);
  const monthlyEur =
    won.filter((l) => l.monthly).length * (offer.monthlyEur ?? 0);
  const spentEur = Math.round(spentThisMonth / FCFA_PER_EUR);

  return (
    <div className={styles.tab}>
      <dl className={styles.kpis}>
        <div>
          <dt>New contacts this week</dt>
          <dd className="num">
            {contactedThisWeek}
            <small
              data-ok={contactedThisWeek >= NEW_CONTACTS_PER_WEEK || undefined}
            >
              of {NEW_CONTACTS_PER_WEEK}
            </small>
          </dd>
        </div>
        <div>
          <dt>Replies</dt>
          <dd className="num">
            {replied}
            <small>
              {everContacted
                ? `${Math.round((replied / everContacted) * 100)}% of ${everContacted} contacted`
                : "Nobody contacted yet"}
            </small>
          </dd>
        </div>
        <div>
          <dt>Clients won</dt>
          <dd className="num">
            {won.length}
            <small>{wonEur.toLocaleString("en-GB")} € in total</small>
          </dd>
        </div>
        <div>
          <dt>Monthly income</dt>
          <dd className="num">
            {monthlyEur} €
            <small
              data-ok={
                monthlyEur > 0 && monthlyEur >= spentEur ? "" : undefined
              }
            >
              Spent this month: {spentEur} €
            </small>
          </dd>
        </div>
      </dl>

      {(due.length > 0 || next.length > 0) && (
        <section className={styles.section} aria-labelledby="tonight-title">
          <h2 id="tonight-title">Tonight</h2>
          {due.length > 0 && (
            <>
              <h3 className={styles.sub}>Follow up ({due.length})</h3>
              <ul className={styles.leads}>
                {due.map((l) => (
                  <LeadRow key={l.id} l={l} offer={offer} today={today} />
                ))}
              </ul>
            </>
          )}
          {next.length > 0 && (
            <>
              <h3 className={styles.sub}>Contact next</h3>
              <ul className={styles.leads}>
                {next.map((l) => (
                  <LeadRow key={l.id} l={l} offer={offer} today={today} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <Funnel leads={leads} />
      <AddLeads />
      <AllLeads leads={leads} offer={offer} today={today} />
      <OfferEditor offer={offer} />
    </div>
  );
}

function Funnel({ leads }: { leads: Lead[] }) {
  const counts = STAGES.map((s) => ({
    ...s,
    n: leads.filter((l) => l.stage === s.id).length,
  }));
  const top = Math.max(1, ...counts.map((c) => c.n));
  return (
    <section className={styles.section} aria-labelledby="funnel-title">
      <div className={styles.sectionHead}>
        <h2 id="funnel-title">Pipeline</h2>
        <span className="num">{leads.length} businesses</span>
      </div>
      <ul className={styles.funnel}>
        {counts.map((c) => (
          <li key={c.id} data-stage={c.id}>
            <span>{c.label}</span>
            <span className={styles.funnelBar}>
              <i style={{ width: `${(c.n / top) * 100}%` }} />
            </span>
            <b className="num">{c.n}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AddLeads() {
  const [key, setKey] = useState(0);
  const one = useSubmit(() => setKey((k) => k + 1));
  const many = useSubmit(() => setKey((k) => k + 1));
  return (
    <section
      className={`card ${styles.form}`}
      aria-labelledby="add-lead-title"
      key={key}
    >
      <h2 id="add-lead-title" className={styles.formTitle}>
        Add businesses
      </h2>
      <form
        className={styles.addRow}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const s = (k: string) => String(f.get(k) ?? "");
          one.submit(() =>
            saveLead(null, {
              name: s("name"),
              city: s("city"),
              country: s("country"),
              reach: s("reach"),
              valueEur: null,
              monthly: false,
              contact: "ok",
              note: "",
            }),
          );
        }}
      >
        <label className="field">
          Name
          <input
            className="input"
            name="name"
            required
            maxLength={120}
            placeholder="Auto-école du Centre"
            autoComplete="off"
          />
        </label>
        <label className="field">
          City
          <input
            className="input"
            name="city"
            maxLength={80}
            placeholder="Lyon"
            autoComplete="off"
          />
        </label>
        <label className="field">
          Country
          <input
            className="input"
            name="country"
            maxLength={60}
            placeholder="France"
            autoComplete="off"
          />
        </label>
        <label className="field">
          Email or website
          <input
            className="input"
            name="reach"
            maxLength={200}
            autoComplete="off"
          />
        </label>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={one.pending}
        >
          <IconPlus /> Add
        </button>
        {one.error && (
          <p className="error" role="alert">
            {one.error}
          </p>
        )}
      </form>
      <details className={styles.more}>
        <summary>Paste a whole list</summary>
        <form
          className={styles.pasteForm}
          onSubmit={(e) => {
            e.preventDefault();
            many.submit(() =>
              addLeads(
                String(new FormData(e.currentTarget).get("lines") ?? ""),
              ),
            );
          }}
        >
          <label className="field">
            One business per line: name, city, country, email or website
            <textarea
              className="input"
              name="lines"
              rows={6}
              placeholder={
                "Auto-école du Centre, Lyon, France, contact@example.fr\nAuto-école Dupont, Liège, Belgique"
              }
            />
          </label>
          {many.error && (
            <p className="error" role="alert">
              {many.error}
            </p>
          )}
          <button type="submit" className="btn" disabled={many.pending}>
            {many.pending ? "Adding…" : "Add them all"}
          </button>
          <p className={styles.note}>
            Names already in your list are skipped. Copy a column from a
            spreadsheet and it works too.
          </p>
        </form>
      </details>
    </section>
  );
}

function AllLeads({
  leads,
  offer,
  today,
}: {
  leads: Lead[];
  offer: Offer;
  today: string;
}) {
  const [stage, setStage] = useState("open");
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return leads.filter(
      (l) =>
        (stage === "all" ||
          (stage === "open" ? !CLOSED.includes(l.stage) : l.stage === stage)) &&
        (!needle ||
          `${l.name} ${l.city} ${l.country}`.toLowerCase().includes(needle)),
    );
  }, [leads, stage, q]);
  return (
    <section className={styles.section} aria-labelledby="all-leads-title">
      <div className={styles.sectionHead}>
        <h2 id="all-leads-title">All businesses</h2>
        <span className="num">{shown.length} shown</span>
      </div>
      <div className={styles.filters}>
        <label className="sr-only" htmlFor="lead-q">
          Search
        </label>
        <input
          id="lead-q"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or city"
          autoComplete="off"
        />
        <label className="sr-only" htmlFor="lead-stage">
          Stage
        </label>
        <select
          id="lead-stage"
          className="input"
          value={stage}
          onChange={(e) => setStage(e.target.value)}
        >
          <option value="open">Still open</option>
          <option value="all">All</option>
          {STAGES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      {shown.length ? (
        <ul className={styles.leads}>
          {shown.slice(0, 100).map((l) => (
            <LeadRow key={l.id} l={l} offer={offer} today={today} />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          {leads.length
            ? "Nothing matches."
            : "No businesses yet. Paste your list of driving schools above."}
        </p>
      )}
      {shown.length > 100 && (
        <p className={styles.note}>
          Showing the first 100. Search to find the others.
        </p>
      )}
    </section>
  );
}

function LeadRow({
  l,
  offer,
  today,
}: {
  l: Lead;
  offer: Offer;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const act = useSubmit();
  const rule = CONTACT_RULES.find((c) => c.id === l.contact)!;
  const overdue =
    l.contact === "ok" &&
    l.stage === "contacted" &&
    l.nextFollowUp &&
    l.nextFollowUp <= today;
  return (
    <li className={styles.lead} data-contact={l.contact} data-stage={l.stage}>
      <div className={styles.leadTop}>
        <button
          type="button"
          className={styles.leadName}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <b>{l.name}</b>
          <small>
            {[l.city, l.country].filter(Boolean).join(", ") || "No city yet"}
            {l.valueEur ? ` · ${l.valueEur} €` : ""}
            {l.monthly ? " + monthly" : ""}
          </small>
          <span className={styles.leadMeta}>
            {l.contact !== "ok" && (
              <span className={styles.rule}>{rule.label}</span>
            )}
            {overdue && <span className={styles.due}>Follow-up due</span>}
            {!overdue && l.stage === "contacted" && l.nextFollowUp && (
              <span>Follow-up {short(l.nextFollowUp)}</span>
            )}
            {l.depositOn && (
              <span className={styles.paid}>
                Deposit paid {short(l.depositOn)}
              </span>
            )}
          </span>
        </button>
        <select
          className={`input ${styles.stageSelect}`}
          aria-label={`Stage of ${l.name}`}
          value={l.stage}
          disabled={act.pending}
          onChange={(e) => act.submit(() => setLeadStage(l.id, e.target.value))}
        >
          {STAGES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
      {open &&
        (editing ? (
          <LeadForm l={l} onDone={() => setEditing(false)} />
        ) : (
          <div className={styles.leadBody}>
            {l.reach && <p className={styles.reach}>{l.reach}</p>}
            {l.note && <p className={styles.noteText}>{l.note}</p>}
            {l.contactedOn && (
              <p className={styles.note}>
                First email {short(l.contactedOn)}, {l.followUps} follow-up
                {l.followUps === 1 ? "" : "s"} since.
              </p>
            )}
            <Draft
              l={l}
              offer={offer}
              onSent={() => act.submit(() => markEmailSent(l.id))}
              pending={act.pending}
            />
            <div className={styles.rowActions}>
              {(l.stage === "won" ||
                l.stage === "proposal" ||
                l.stage === "call") &&
                !l.depositOn && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={act.pending}
                    onClick={() => {
                      if (!l.valueEur)
                        return act.setError(
                          "Add the price in euros first (Edit).",
                        );
                      const eur = Math.round(
                        (l.valueEur * offer.depositPct) / 100,
                      );
                      if (
                        confirm(
                          `Record a ${eur} € deposit from ${l.name} as money received?`,
                        )
                      )
                        act.submit(() => depositReceived(l.id));
                    }}
                  >
                    Deposit received
                  </button>
                )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditing(true)}
              >
                Edit
              </button>
            </div>
          </div>
        ))}
    </li>
  );
}

function Draft({
  l,
  offer,
  onSent,
  pending,
}: {
  l: Lead;
  offer: Offer;
  onSent: () => void;
  pending: boolean;
}) {
  const id = templateFor(l.stage, l.followUps);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<"" | "subject" | "body">("");
  if (l.contact === "never")
    return <p className={styles.blocked}>Never contact this business.</p>;
  if (l.contact === "hold")
    return (
      <p className={styles.blocked}>
        Waiting for their reply: no email until they write back.
      </p>
    );
  if (!id) return null;
  const mail = fillTemplate(offer.templates[id], offer, l);
  const problems = breaksRules(`${mail.subject}\n${mail.body}`);
  const copy = async (what: "subject" | "body") => {
    const ok = await copyText(
      what === "subject" ? mail.subject : mail.body,
      what === "subject" ? subjectRef.current : bodyRef.current,
    );
    if (ok) {
      setCopied(what);
      setTimeout(() => setCopied(""), 1800);
    }
  };
  const sendable = id !== "proposal";
  return (
    <div className={styles.draft}>
      <div className={styles.draftHead}>
        <b>{TEMPLATE_LABELS[id]}</b>
        <small>Read it, change what you want, send it yourself.</small>
      </div>
      <label className="field">
        Subject
        <span className={styles.copyRow}>
          <input
            ref={subjectRef}
            className="input"
            readOnly
            value={mail.subject}
          />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => copy("subject")}
          >
            {copied === "subject" ? "Copied" : "Copy"}
          </button>
        </span>
      </label>
      <label className="field">
        Email
        <textarea
          ref={bodyRef}
          className="input"
          readOnly
          rows={Math.min(14, mail.body.split("\n").length + 1)}
          value={mail.body}
        />
      </label>
      {problems.length > 0 && (
        <p className={styles.warn}>
          This draft contains {problems.join(" and ")}. Outreach emails go
          without them: edit the template.
        </p>
      )}
      <div className={styles.rowActions}>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => copy("body")}
        >
          {copied === "body" ? "Copied" : "Copy the email"}
        </button>
        {sendable && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={pending}
            onClick={onSent}
          >
            I sent it
          </button>
        )}
      </div>
    </div>
  );
}

function LeadForm({ l, onDone }: { l: Lead; onDone: () => void }) {
  const save = useSubmit(onDone);
  const del = useSubmit();
  return (
    <form
      className={styles.leadBody}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "");
        const v = s("valueEur").replace(/\s/g, "");
        save.submit(() =>
          saveLead(l.id, {
            name: s("name"),
            city: s("city"),
            country: s("country"),
            reach: s("reach"),
            valueEur: v ? Number(v) : null,
            monthly: f.get("monthly") === "on",
            contact: s("contact") as "ok" | "hold" | "never",
            note: s("note"),
          }),
        );
      }}
    >
      <label className="field">
        Name
        <input
          className="input"
          name="name"
          required
          maxLength={120}
          defaultValue={l.name}
        />
      </label>
      <div className={styles.formRow}>
        <label className="field">
          City
          <input
            className="input"
            name="city"
            maxLength={80}
            defaultValue={l.city}
          />
        </label>
        <label className="field">
          Country
          <input
            className="input"
            name="country"
            maxLength={60}
            defaultValue={l.country}
          />
        </label>
      </div>
      <label className="field">
        Email or website
        <input
          className="input"
          name="reach"
          maxLength={200}
          defaultValue={l.reach}
        />
      </label>
      <div className={styles.formRow}>
        <label className="field">
          Price (€)
          <input
            className="input"
            name="valueEur"
            inputMode="numeric"
            pattern="[0-9 ]*"
            defaultValue={l.valueEur ?? ""}
          />
        </label>
        <label className="field">
          Contact
          <select className="input" name="contact" defaultValue={l.contact}>
            {CONTACT_RULES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={styles.check}>
        <input type="checkbox" name="monthly" defaultChecked={l.monthly} />{" "}
        Takes the monthly plan
      </label>
      <label className="field">
        Notes
        <textarea
          className="input"
          name="note"
          rows={3}
          maxLength={1000}
          defaultValue={l.note}
          placeholder="Who you spoke to, what they said"
        />
      </label>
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
          {save.pending ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-danger"
          disabled={del.pending}
          onClick={() => {
            if (confirm(`Delete ${l.name} from your list?`))
              del.submit(() => deleteLead(l.id));
          }}
        >
          Delete
        </button>
      </div>
    </form>
  );
}

function OfferEditor({ offer }: { offer: Offer }) {
  const save = useSubmit();
  const [tpl, setTpl] = useState<TemplateId>("first");
  const [templates, setTemplates] = useState(offer.templates);
  const problems = breaksRules(
    `${templates[tpl].subject}\n${templates[tpl].body}`,
  );
  return (
    <details className={styles.more}>
      <summary>Your offer and email templates</summary>
      <form
        className={`card ${styles.form}`}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const s = (k: string) => String(f.get(k) ?? "");
          const num = (k: string) =>
            s(k).trim() ? Number(s(k).replace(/\s/g, "")) : null;
          save.submit(() =>
            saveOffer({
              name: s("name"),
              priceEur: num("priceEur"),
              includes: s("includes")
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
              depositPct: num("depositPct") ?? 50,
              deliveryDays: num("deliveryDays") ?? 10,
              monthlyEur: num("monthlyEur"),
              monthlyIncludes: s("monthlyIncludes"),
              templates,
            }),
          );
        }}
      >
        <label className="field">
          Package
          <input
            className="input"
            name="name"
            required
            maxLength={100}
            defaultValue={offer.name}
          />
        </label>
        <label className="field">
          What&apos;s included, one per line
          <textarea
            className="input"
            name="includes"
            rows={4}
            defaultValue={offer.includes.join("\n")}
          />
        </label>
        <div className={styles.formRow}>
          <label className="field">
            Price (€)
            <input
              className="input"
              name="priceEur"
              inputMode="numeric"
              pattern="[0-9 ]*"
              defaultValue={offer.priceEur ?? ""}
              placeholder="Set it"
            />
          </label>
          <label className="field">
            Deposit (%)
            <input
              className="input"
              name="depositPct"
              type="number"
              min={0}
              max={100}
              defaultValue={offer.depositPct}
            />
          </label>
          <label className="field">
            Delivery (days)
            <input
              className="input"
              name="deliveryDays"
              type="number"
              min={1}
              max={120}
              defaultValue={offer.deliveryDays}
            />
          </label>
        </div>
        <div className={styles.formRow}>
          <label className="field">
            Monthly plan (€)
            <input
              className="input"
              name="monthlyEur"
              inputMode="numeric"
              pattern="[0-9 ]*"
              defaultValue={offer.monthlyEur ?? ""}
              placeholder="Set it"
            />
          </label>
          <label className="field">
            The monthly plan covers
            <input
              className="input"
              name="monthlyIncludes"
              maxLength={200}
              defaultValue={offer.monthlyIncludes}
            />
          </label>
        </div>

        <fieldset className={styles.tplField}>
          <legend>Email templates</legend>
          <div className={styles.seg} role="radiogroup" aria-label="Template">
            {(Object.keys(TEMPLATE_LABELS) as TemplateId[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={tpl === k}
                onClick={() => setTpl(k)}
              >
                {TEMPLATE_LABELS[k]}
              </button>
            ))}
          </div>
          <label className="field">
            Subject
            <input
              className="input"
              value={templates[tpl].subject}
              maxLength={200}
              onChange={(e) =>
                setTemplates({
                  ...templates,
                  [tpl]: { ...templates[tpl], subject: e.target.value },
                })
              }
            />
          </label>
          <label className="field">
            Email
            <textarea
              className="input"
              rows={12}
              value={templates[tpl].body}
              maxLength={4000}
              onChange={(e) =>
                setTemplates({
                  ...templates,
                  [tpl]: { ...templates[tpl], body: e.target.value },
                })
              }
            />
          </label>
          <p className={styles.note}>
            {"{name}"} and {"{city}"} are filled in for each business. The
            proposal also uses {"{includes}"}, {"{price}"}, {"{deposit}"},{" "}
            {"{days}"} and {"{monthly}"}. No links and no phone number in
            outreach emails.
          </p>
          {problems.length > 0 && (
            <p className={styles.warn}>
              This template contains {problems.join(" and ")}.
            </p>
          )}
        </fieldset>
        {save.error && (
          <p className="error" role="alert">
            {save.error}
          </p>
        )}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={save.pending}
        >
          {save.pending ? "Saving…" : "Save the offer and templates"}
        </button>
      </form>
    </details>
  );
}
