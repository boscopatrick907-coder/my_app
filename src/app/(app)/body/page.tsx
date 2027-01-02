import type { Metadata } from "next";
import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { getBody, groomDue } from "@/lib/body-queries";
import { nowIn } from "@/lib/dates";
import { getPlanBasics } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import styles from "./body.module.css";
import { CareTab } from "./care-tab";
import { StyleTab } from "./style-tab";
import { TrainingTab } from "./training-tab";

export const metadata: Metadata = { title: "Body" };

export default function BodyPage() {
  return (
    <Suspense
      fallback={
        <div
          className="skeleton"
          style={{ height: 480, marginTop: 28, borderRadius: 10 }}
          aria-label="Loading body"
        />
      }
    >
      <BodyView />
    </Suspense>
  );
}

async function BodyView() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const today = nowIn(tz).day;
  await getPlanBasics(user.id, today);
  const b = await getBody(user.id, today);
  const items = b.items.map((i) => ({
    id: i.id,
    list: i.list,
    category: i.category,
    name: i.name,
    status: i.status,
    priceFcfa: i.priceFcfa,
  }));
  const due = b.grooming.filter((g) => groomDue(g, today)).length;
  return (
    <>
      <header className={styles.head}>
        <h1 className="display">Body</h1>
        <p>
          No gym needed: 10 minutes every morning, a longer session on Saturday,
          one run a week. Then skin, grooming and clothes.
        </p>
      </header>
      <Tabs
        label="Body"
        tabs={[
          {
            id: "training",
            label: "Training",
            content: (
              <TrainingTab
                today={today}
                start={b.start}
                runDay={b.runDay}
                logs={b.logs.map((l) => ({
                  id: l.id,
                  day: l.day,
                  kind: l.kind,
                  session: l.session,
                  rounds: l.rounds,
                  minutes: l.minutes,
                  meters: l.meters,
                  pushups: l.pushups,
                  feel: l.feel,
                }))}
                tests={b.tests.map((t) => ({
                  id: t.id,
                  day: t.day,
                  pushups: t.pushups,
                  plankSec: t.plankSec,
                  squats: t.squats,
                  runMin: t.runMin,
                  weightKg: t.weightKg,
                }))}
              />
            ),
          },
          {
            id: "care",
            label: "Care",
            count: due ? String(due) : undefined,
            content: (
              <CareTab
                today={today}
                grooming={b.grooming.map((g) => ({
                  id: g.id,
                  title: g.title,
                  everyDays: g.everyDays,
                  lastDone: g.lastDone,
                }))}
                items={items}
              />
            ),
          },
          { id: "style", label: "Style", content: <StyleTab items={items} /> },
        ]}
      />
    </>
  );
}
