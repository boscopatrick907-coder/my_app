import type { Metadata } from "next";
import { Suspense } from "react";
import { Tabs } from "@/components/tabs";
import { getBusiness } from "@/lib/business-queries";
import { addMonths, formatMonth, monthOf, nowIn } from "@/lib/dates";
import { getMoney, getPlanBasics } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import { ClientsTab } from "./clients-tab";
import { MoneyBoard } from "./money-board";
import styles from "./money.module.css";
import { StartupTab } from "./startup-tab";

export const metadata: Metadata = { title: "Money" };

export default function MoneyPage({ searchParams }: PageProps<"/money">) {
  return (
    <Suspense
      fallback={
        <div
          className="skeleton"
          style={{ height: 420, marginTop: 28, borderRadius: 10 }}
          aria-label="Loading money"
        />
      }
    >
      <MoneyView searchParams={searchParams} />
    </Suspense>
  );
}

async function MoneyView({
  searchParams,
}: {
  searchParams: PageProps<"/money">["searchParams"];
}) {
  const [user, tz, sp] = await Promise.all([getUser(), getTz(), searchParams]);
  const today = nowIn(tz).day;
  const current = monthOf(today);
  const month =
    typeof sp.m === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) &&
    sp.m <= current
      ? sp.m
      : current;
  const basics = await getPlanBasics(user.id, today);
  const [money, thisMonth, biz] = await Promise.all([
    getMoney(user.id, month),
    month === current ? null : getMoney(user.id, current),
    getBusiness(user.id),
  ]);
  const now = thisMonth ?? money;
  const daysLogged = new Set(money.rows.map((r) => r.day)).size;
  const activeLeads = biz.leads.filter(
    (l) => !["won", "delivered", "lost"].includes(l.stage),
  ).length;
  return (
    <>
      <header className={styles.head}>
        <div>
          <h1 className="display">Money</h1>
          <p>
            Sell websites now. Turn what clients tell you into a startup. Keep
            every franc in view.
          </p>
        </div>
      </header>
      <Tabs
        label="Money"
        tabs={[
          {
            id: "clients",
            label: "Clients",
            count: String(activeLeads),
            content: (
              <ClientsTab
                today={today}
                offer={biz.offer}
                spentThisMonth={now.spent}
                leads={biz.leads.map((l) => ({
                  id: l.id,
                  name: l.name,
                  city: l.city,
                  country: l.country,
                  reach: l.reach,
                  stage: l.stage,
                  contact: l.contact,
                  valueEur: l.valueEur,
                  monthly: l.monthly,
                  contactedOn: l.contactedOn,
                  followUps: l.followUps,
                  nextFollowUp: l.nextFollowUp,
                  wonOn: l.wonOn,
                  depositOn: l.depositOn,
                  note: l.note,
                }))}
              />
            ),
          },
          {
            id: "startup",
            label: "Startup",
            content: (
              <StartupTab
                today={today}
                startup={biz.startup}
                industries={biz.industries.map((i) => ({
                  id: i.id,
                  name: i.name,
                  scores: i.scores,
                  note: i.note,
                }))}
                interviews={biz.interviews.map((i) => ({
                  id: i.id,
                  day: i.day,
                  who: i.who,
                  industry: i.industry,
                  problem: i.problem,
                  tools: i.tools,
                  wouldPay: i.wouldPay,
                  quote: i.quote,
                }))}
                programmes={biz.programmes.map((f) => ({
                  id: f.id,
                  name: f.name,
                  kind: f.kind,
                  url: f.url,
                  what: f.what,
                  deadline: f.deadline,
                  status: f.status,
                  note: f.note,
                }))}
              />
            ),
          },
          {
            id: "expenses",
            label: "Expenses",
            content: (
              <MoneyBoard
                key={month}
                today={today}
                month={month}
                monthLabel={formatMonth(month)}
                prevMonth={addMonths(month, -1)}
                nextMonth={month < current ? addMonths(month, 1) : null}
                isCurrent={month === current}
                budget={basics.monthlyBudget}
                spent={money.spent}
                received={money.received}
                saved={money.saved}
                daysLogged={daysLogged}
                rows={money.rows.map((r) => ({
                  id: r.id,
                  day: r.day,
                  amount: r.amount,
                  note: r.note,
                  kind: r.kind as "spent" | "received" | "saved",
                }))}
              />
            ),
          },
        ]}
      />
    </>
  );
}
