import type { Metadata } from "next";
import { Suspense } from "react";
import { addMonths, formatMonth, monthOf, nowIn } from "@/lib/dates";
import { getMoney, getPlanBasics } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import { MoneyBoard } from "./money-board";

export const metadata: Metadata = { title: "Money" };

export default function MoneyPage({ searchParams }: PageProps<"/money">) {
  return (
    <Suspense fallback={<div className="skeleton" style={{ height: 420, marginTop: 28, borderRadius: 20 }} aria-label="Loading money" />}>
      <MoneyView searchParams={searchParams} />
    </Suspense>
  );
}

async function MoneyView({ searchParams }: { searchParams: PageProps<"/money">["searchParams"] }) {
  const [user, tz, sp] = await Promise.all([getUser(), getTz(), searchParams]);
  const today = nowIn(tz).day;
  const current = monthOf(today);
  const month = typeof sp.m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) && sp.m <= current ? sp.m : current;
  const [basics, money] = await Promise.all([getPlanBasics(user.id, today), getMoney(user.id, month)]);
  const daysLogged = new Set(money.rows.map((r) => r.day)).size;
  return (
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
      rows={money.rows.map((r) => ({ id: r.id, day: r.day, amount: r.amount, note: r.note, kind: r.kind as "spent" | "received" | "saved" }))}
    />
  );
}
