"use client";

import { useState } from "react";
import {
  addFunding,
  addIndustry,
  addInterview,
  deleteFunding,
  deleteIndustry,
  deleteInterview,
  saveIndustryNote,
  saveStartup,
  setIndustryScore,
  updateFunding,
} from "@/app/business-actions";
import { IconExternal, IconPlus, IconX } from "@/components/icons";
import {
  FUNDING_STATUSES,
  INDUSTRY_CRITERIA,
  STARTUP_FIELDS,
  interviewQuestions,
  startupSteps,
  type Startup,
} from "@/lib/business";
import { formatDay } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import styles from "./business.module.css";
import { copyText } from "./copy";

type Industry = { id: string; name: string; scores: number[]; note: string };
type Interview = {
  id: string;
  day: string;
  who: string;
  industry: string;
  problem: string;
  tools: string;
  wouldPay: string;
  quote: string;
};
type Programme = {
  id: string;
  name: string;
  kind: string;
  url: string;
  what: string;
  deadline: string | null;
  status: string;
  note: string;
};

const total = (i: Industry) =>
  INDUSTRY_CRITERIA.reduce((s, _, k) => s + (i.scores[k] ?? 0), 0);
const scored = (i: Industry) =>
  INDUSTRY_CRITERIA.every((_, k) => (i.scores[k] ?? 0) > 0);

export function StartupTab(props: {
  today: string;
  startup: Startup;
  industries: Industry[];
  interviews: Interview[];
  programmes: Programme[];
}) {
  const { startup, industries, interviews, programmes } = props;
  const ranked = [...industries].sort((a, b) => total(b) - total(a));
  const top = ranked.find(scored) ?? null;
  const steps = startupSteps({
    scored: industries.filter(scored).length,
    interviews: top
      ? interviews.filter((i) => i.industry === top.name).length
      : interviews.length,
    s: startup,
    fundingSent: programmes.filter((p) =>
      ["sent", "interview", "accepted", "no"].includes(p.status),
    ).length,
  });
  const current = steps.findIndex((s) => !s.done);
  return (
    <div className={styles.tab}>
      <section className={styles.section} aria-labelledby="path-title">
        <div className={styles.sectionHead}>
          <h2 id="path-title">From research to funding</h2>
          <span className="num">
            {current === -1 ? "All six done" : `Step ${current + 1} of 6`}
          </span>
        </div>
        <p className={styles.note}>
          Funders back a real problem with proof: people who use it, then people
          who pay. Each step has a test, and the app checks it for you.
        </p>
        <ol className={styles.steps}>
          {steps.map((s, i) => (
            <li
              key={s.name}
              data-state={s.done ? "done" : i === current ? "now" : "later"}
            >
              <b>{s.name}</b>
              <span>{s.test}</span>
              <small className="num">{s.progress}</small>
            </li>
          ))}
        </ol>
        <p className={styles.note}>
          Decide the industry by 31 March. Its interviews decide the June go or
          no-go.
        </p>
      </section>

      <Industries ranked={ranked} top={top} />
      <Interviews
        today={props.today}
        interviews={interviews}
        industries={ranked}
        top={top}
      />
      <OnePager startup={startup} />
      <Funding programmes={programmes} />
    </div>
  );
}

/* ---------- industries ---------- */

function Industries({
  ranked,
  top,
}: {
  ranked: Industry[];
  top: Industry | null;
}) {
  const [key, setKey] = useState(0);
  const add = useSubmit(() => setKey((k) => k + 1));
  return (
    <section className={styles.section} aria-labelledby="ind-title">
      <div className={styles.sectionHead}>
        <h2 id="ind-title">Industries</h2>
        <span>
          {top ? `Leading: ${top.name}` : "Score each one from 1 to 5"}
        </span>
      </div>
      <p className={styles.note}>
        {INDUSTRY_CRITERIA.map(
          (c) => `${c.label}: ${c.hint.toLowerCase()}`,
        ).join(". ")}
        . Score from what owners tell you, not from guesses.
      </p>
      <ul className={styles.industries}>
        {ranked.map((i, n) => (
          <IndustryCard key={i.id} i={i} rank={scored(i) ? n + 1 : null} />
        ))}
      </ul>
      <form
        key={key}
        className={styles.lineForm}
        onSubmit={(e) => {
          e.preventDefault();
          add.submit(() =>
            addIndustry(
              String(new FormData(e.currentTarget).get("name") ?? ""),
            ),
          );
        }}
      >
        <label className="sr-only" htmlFor="ind-name">
          Another industry
        </label>
        <input
          id="ind-name"
          className="input"
          name="name"
          maxLength={80}
          required
          placeholder="Another industry"
          autoComplete="off"
        />
        <button type="submit" className="btn" disabled={add.pending}>
          <IconPlus /> Add
        </button>
        {add.error && (
          <p className="error" role="alert">
            {add.error}
          </p>
        )}
      </form>
    </section>
  );
}

function IndustryCard({ i, rank }: { i: Industry; rank: number | null }) {
  const act = useSubmit();
  const [note, setNote] = useState(i.note);
  const [open, setOpen] = useState(false);
  return (
    <li className={styles.industry} data-rank={rank ?? undefined}>
      <div className={styles.industryHead}>
        <button
          type="button"
          className={styles.industryName}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <b>
            {rank && <span className={styles.rank}>{rank}</span>}
            {i.name}
          </b>
          <small>
            {scored(i)
              ? i.note || "Tap to change the scores"
              : "Not scored yet: tap to score"}
          </small>
        </button>
        <span className="num">{total(i)} / 30</span>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Remove ${i.name}`}
          disabled={act.pending}
          onClick={() => {
            if (confirm(`Remove ${i.name}?`))
              act.submit(() => deleteIndustry(i.id));
          }}
        >
          <IconX />
        </button>
      </div>
      {open && (
        <>
          <div className={styles.scores}>
            {INDUSTRY_CRITERIA.map((c, k) => (
              <label key={c.id} title={c.hint}>
                <small>{c.label}</small>
                <select
                  className="input"
                  value={i.scores[k] ?? 0}
                  disabled={act.pending}
                  onChange={(e) =>
                    act.submit(() =>
                      setIndustryScore(i.id, k, Number(e.target.value)),
                    )
                  }
                >
                  <option value={0}>–</option>
                  {[1, 2, 3, 4, 5].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <input
            className={`input ${styles.quietInput}`}
            aria-label={`Note on ${i.name}`}
            value={note}
            maxLength={300}
            placeholder="A note: what you heard, who you know…"
            onChange={(e) => setNote(e.target.value)}
            onBlur={() =>
              note.trim() !== i.note &&
              act.submit(() => saveIndustryNote(i.id, note))
            }
          />
        </>
      )}
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </li>
  );
}

/* ---------- interviews ---------- */

function Interviews({
  today,
  interviews,
  industries,
  top,
}: {
  today: string;
  interviews: Interview[];
  industries: Industry[];
  top: Industry | null;
}) {
  const [key, setKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const add = useSubmit(() => {
    setKey((k) => k + 1);
    setFormOpen(false);
  });
  const del = useSubmit();
  const tally = new Map<string, number>();
  for (const i of interviews) {
    const k = i.problem.trim().toLowerCase();
    if (k) tally.set(k, (tally.get(k) ?? 0) + 1);
  }
  const problems = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const yes = interviews.filter((i) => i.wouldPay === "yes").length;
  return (
    <section className={styles.section} aria-labelledby="int-title">
      <div className={styles.sectionHead}>
        <h2 id="int-title">Problem interviews</h2>
        <span className="num">
          {interviews.length} done, {yes} would pay
        </span>
      </div>
      <details className={styles.more}>
        <summary>The 4 questions to ask on every sales call</summary>
        <ol className={styles.questions}>
          {interviewQuestions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
        <p className={styles.note}>
          Ask about the past, not about your idea. Write down their words.
        </p>
      </details>
      <details
        className={styles.more}
        open={formOpen}
        onToggle={(e) => setFormOpen(e.currentTarget.open)}
      >
        <summary>Log an interview</summary>
        <form
          key={key}
          className={`card ${styles.form}`}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const s = (k: string) => String(f.get(k) ?? "");
            add.submit(() =>
              addInterview({
                day: s("day"),
                who: s("who"),
                industry: s("industry"),
                problem: s("problem"),
                tools: s("tools"),
                wouldPay: s("wouldPay") as "yes" | "maybe" | "no",
                quote: s("quote"),
              }),
            );
          }}
        >
          <div className={styles.formRow}>
            <label className="field">
              Who
              <input
                className="input"
                name="who"
                required
                maxLength={120}
                placeholder="Owner, Auto-école du Centre"
                autoComplete="off"
              />
            </label>
            <label className="field">
              Industry
              <select
                className="input"
                name="industry"
                defaultValue={top?.name ?? industries[0]?.name ?? ""}
              >
                {industries.map((i) => (
                  <option key={i.id} value={i.name}>
                    {i.name}
                  </option>
                ))}
                <option value="">Other</option>
              </select>
            </label>
          </div>
          <label className="field">
            Biggest time-waster, in a few words
            <input
              className="input"
              name="problem"
              maxLength={160}
              placeholder="Rescheduling driving lessons by phone"
              autoComplete="off"
            />
          </label>
          <div className={styles.formRow}>
            <label className="field">
              What they use or pay for now
              <input
                className="input"
                name="tools"
                maxLength={200}
                placeholder="Paper diary, WhatsApp"
                autoComplete="off"
              />
            </label>
            <label className="field">
              Would pay monthly?
              <select className="input" name="wouldPay" defaultValue="maybe">
                <option value="yes">Yes</option>
                <option value="maybe">Maybe</option>
                <option value="no">No</option>
              </select>
            </label>
            <label className="field">
              Day
              <input
                className="input"
                name="day"
                type="date"
                required
                defaultValue={today}
                max={today}
              />
            </label>
          </div>
          <label className="field">
            Their words
            <input
              className="input"
              name="quote"
              maxLength={500}
              placeholder="“I lose two hours a day on the phone”"
              autoComplete="off"
            />
          </label>
          {add.error && (
            <p className="error" role="alert">
              {add.error}
            </p>
          )}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={add.pending}
          >
            {add.pending ? "Saving…" : "Save the interview"}
          </button>
        </form>
      </details>
      {problems.length > 0 && (
        <div className={styles.tally}>
          <h3 className={styles.sub}>Problems heard most</h3>
          <ul>
            {problems.map(([p, n]) => (
              <li key={p}>
                <span>{p}</span>
                <b className="num">{n}×</b>
              </li>
            ))}
          </ul>
          <p className={styles.note}>
            Write the problem the same way each time you hear it, so it adds up
            here.
          </p>
        </div>
      )}
      {interviews.length > 0 && (
        <ul className={styles.interviews}>
          {interviews.map((i) => (
            <li key={i.id}>
              <div>
                <b>{i.who}</b>
                <small className="num">
                  {formatDay(i.day, { day: "numeric", month: "short" })}
                  {i.industry && ` · ${i.industry}`} · would pay: {i.wouldPay}
                </small>
                {i.problem && <span>{i.problem}</span>}
                {i.tools && <small>Uses: {i.tools}</small>}
                {i.quote && <q>{i.quote}</q>}
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Delete the interview with ${i.who}`}
                disabled={del.pending}
                onClick={() => {
                  if (confirm(`Delete the interview with ${i.who}?`))
                    del.submit(() => deleteInterview(i.id));
                }}
              >
                <IconX />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------- the one-pager ---------- */

function OnePager({ startup }: { startup: Startup }) {
  const save = useSubmit();
  const [copied, setCopied] = useState(false);
  const filled = STARTUP_FIELDS.filter((f) =>
    String(startup[f.id]).trim(),
  ).length;
  const asText = [
    ...STARTUP_FIELDS.filter((f) => String(startup[f.id]).trim()).map(
      (f) => `${f.label}: ${startup[f.id]}`,
    ),
    `Traction: ${startup.pilots} pilots, ${startup.paying} paying, ${startup.mrrEur} € a month.`,
  ].join("\n\n");
  return (
    <section className={styles.section} aria-labelledby="pager-title">
      <div className={styles.sectionHead}>
        <h2 id="pager-title">The one-pager</h2>
        <span className="num">
          {filled} of {STARTUP_FIELDS.length} written
        </span>
      </div>
      <p className={styles.note}>
        What every accelerator and investor asks. Fill it from the interviews;
        it becomes your pitch deck.
      </p>
      <details className={styles.more}>
        <summary>
          {filled ? "Open the one-pager" : "Write the one-pager"}
        </summary>
        <form
          className={`card ${styles.form}`}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const s = (k: string) => String(f.get(k) ?? "");
            const n = (k: string) => Number(s(k) || 0);
            save.submit(() =>
              saveStartup({
                ...Object.fromEntries(
                  STARTUP_FIELDS.map((x) => [x.id, s(x.id)]),
                ),
                deckUrl: s("deckUrl"),
                pilots: n("pilots"),
                paying: n("paying"),
                mrrEur: n("mrrEur"),
              }),
            );
          }}
        >
          {STARTUP_FIELDS.map((x) => (
            <label key={x.id} className="field">
              {x.label}
              <textarea
                className="input"
                name={x.id}
                rows={x.id === "oneLiner" ? 2 : 3}
                maxLength={x.id === "oneLiner" ? 200 : 600}
                defaultValue={String(startup[x.id])}
                placeholder={x.hint}
              />
            </label>
          ))}
          <div className={styles.formRow}>
            <label className="field">
              Pilots
              <input
                className="input"
                name="pilots"
                type="number"
                min={0}
                defaultValue={startup.pilots}
              />
            </label>
            <label className="field">
              Paying customers
              <input
                className="input"
                name="paying"
                type="number"
                min={0}
                defaultValue={startup.paying}
              />
            </label>
            <label className="field">
              Monthly revenue (€)
              <input
                className="input"
                name="mrrEur"
                type="number"
                min={0}
                defaultValue={startup.mrrEur}
              />
            </label>
          </div>
          <label className="field">
            Pitch deck link
            <input
              className="input"
              name="deckUrl"
              type="url"
              maxLength={500}
              defaultValue={startup.deckUrl}
              placeholder="https://"
            />
          </label>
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
              {save.pending ? "Saving…" : "Save the one-pager"}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!filled}
              onClick={async () => {
                if (await copyText(asText)) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }
              }}
            >
              {copied ? "Copied" : "Copy as text"}
            </button>
          </div>
        </form>
      </details>
    </section>
  );
}

/* ---------- funding ---------- */

function Funding({ programmes }: { programmes: Programme[] }) {
  const [adding, setAdding] = useState(false);
  const add = useSubmit(() => setAdding(false));
  return (
    <section className={styles.section} aria-labelledby="fund-title">
      <div className={styles.sectionHead}>
        <h2 id="fund-title">Funding</h2>
        <span className="num">
          {programmes.filter((p) => p.status === "sent").length} sent
        </span>
      </div>
      <p className={styles.note}>
        Apply once you have pilots or paying customers. These were added from
        memory: amounts, rules and dates change every year, so check each
        official site and set the deadline.
      </p>
      <ul className={styles.programmes}>
        {programmes.map((p) => (
          <ProgrammeRow key={p.id} p={p} />
        ))}
      </ul>
      {adding ? (
        <form
          className={`card ${styles.form}`}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const s = (k: string) => String(f.get(k) ?? "");
            add.submit(() =>
              addFunding({
                name: s("name"),
                kind: s("kind") as "accelerator",
                url: s("url"),
                what: s("what"),
                deadline: s("deadline") || null,
              }),
            );
          }}
        >
          <div className={styles.formRow}>
            <label className="field">
              Name
              <input className="input" name="name" required maxLength={120} />
            </label>
            <label className="field">
              Type
              <select className="input" name="kind" defaultValue="accelerator">
                <option value="accelerator">Accelerator</option>
                <option value="incubator">Incubator</option>
                <option value="grant">Grant</option>
                <option value="competition">Competition</option>
                <option value="investor">Investor</option>
              </select>
            </label>
          </div>
          <div className={styles.formRow}>
            <label className="field">
              Link
              <input
                className="input"
                name="url"
                type="url"
                maxLength={500}
                placeholder="https://"
              />
            </label>
            <label className="field">
              Deadline
              <input className="input" name="deadline" type="date" />
            </label>
          </div>
          <label className="field">
            What it offers
            <input className="input" name="what" maxLength={300} />
          </label>
          {add.error && (
            <p className="error" role="alert">
              {add.error}
            </p>
          )}
          <div className={styles.rowActions}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={add.pending}
            >
              Add
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          <IconPlus /> Add a programme or investor
        </button>
      )}
    </section>
  );
}

function ProgrammeRow({ p }: { p: Programme }) {
  const act = useSubmit();
  return (
    <li className={styles.programme} data-status={p.status}>
      <div className={styles.progText}>
        <b>
          {p.url ? (
            <a href={p.url} target="_blank" rel="noreferrer">
              {p.name}
              <IconExternal width={13} height={13} />
            </a>
          ) : (
            p.name
          )}
        </b>
        <small>
          {p.kind[0].toUpperCase() + p.kind.slice(1)}
          {p.what && ` · ${p.what}`}
        </small>
      </div>
      <div className={styles.progControls}>
        <label className="sr-only" htmlFor={`dl-${p.id}`}>
          Deadline for {p.name}
        </label>
        <input
          id={`dl-${p.id}`}
          className="input"
          type="date"
          value={p.deadline ?? ""}
          disabled={act.pending}
          onChange={(e) =>
            act.submit(() =>
              updateFunding(p.id, { deadline: e.target.value || null }),
            )
          }
        />
        <select
          className="input"
          aria-label={`Status of ${p.name}`}
          value={p.status}
          disabled={act.pending}
          onChange={(e) =>
            act.submit(() => updateFunding(p.id, { status: e.target.value }))
          }
        >
          {FUNDING_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Remove ${p.name}`}
          disabled={act.pending}
          onClick={() => {
            if (confirm(`Remove ${p.name}?`))
              act.submit(() => deleteFunding(p.id));
          }}
        >
          <IconX />
        </button>
      </div>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </li>
  );
}
