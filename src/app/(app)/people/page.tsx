import type { Metadata } from "next";
import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { nowIn } from "@/lib/dates";
import { contactDue } from "@/lib/people";
import { getPeople } from "@/lib/people-queries";
import { getPlanBasics } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import { ConfidenceTab } from "./confidence-tab";
import { PeopleTab } from "./people-tab";
import styles from "./people.module.css";
import { SkillsTab } from "./skills-tab";

export const metadata: Metadata = { title: "People" };

export default function PeoplePage() {
  return (
    <Suspense
      fallback={
        <div
          className="skeleton"
          style={{ height: 480, marginTop: 28, borderRadius: 10 }}
          aria-label="Loading people"
        />
      }
    >
      <PeopleView />
    </Suspense>
  );
}

async function PeopleView() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const today = nowIn(tz).day;
  await getPlanBasics(user.id, today);
  const d = await getPeople(user.id, today);
  const people = d.people.map((p) => ({
    id: p.id,
    name: p.name,
    circle: p.circle,
    everyDays: p.everyDays,
    lastContact: p.lastContact,
    birthday: p.birthday,
    notes: p.notes,
    askNext: p.askNext,
  }));
  const contacts = d.contacts.map((c) => ({
    id: c.id,
    personId: c.personId,
    day: c.day,
    kind: c.kind,
    note: c.note,
  }));
  const due = people.filter(
    (p) => contactDue(p, today) && p.lastContact !== today,
  ).length;
  return (
    <>
      <header className={styles.head}>
        <h1 className="display">People</h1>
        <p>
          Stay close to the people who matter, talk to someone new every day,
          and get a little braver every week.
        </p>
      </header>
      <Tabs
        label="People"
        tabs={[
          {
            id: "people",
            label: "People",
            count: due ? String(due) : undefined,
            content: (
              <PeopleTab today={today} people={people} contacts={contacts} />
            ),
          },
          {
            id: "confidence",
            label: "Confidence",
            content: (
              <ConfidenceTab
                today={today}
                start={d.start}
                contacts={contacts}
                challenges={d.challenges.map((c) => ({
                  id: c.id,
                  day: c.day,
                  challenge: c.challenge,
                  note: c.note,
                  feel: c.feel,
                }))}
              />
            ),
          },
          { id: "skills", label: "Skills", content: <SkillsTab /> },
        ]}
      />
    </>
  );
}
