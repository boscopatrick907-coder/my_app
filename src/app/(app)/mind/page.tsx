import type { Metadata } from "next";
import { Suspense } from "react";
import { nowIn } from "@/lib/dates";
import { getMind } from "@/lib/mind-queries";
import { getPlanBasics } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import { MindBoard } from "./mind-board";

export const metadata: Metadata = { title: "Mind" };

export default function MindPage() {
  return (
    <Suspense
      fallback={
        <div
          className="skeleton"
          style={{ height: 480, marginTop: 28, borderRadius: 10 }}
          aria-label="Loading mind"
        />
      }
    >
      <MindView />
    </Suspense>
  );
}

async function MindView() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const today = nowIn(tz).day;
  await getPlanBasics(user.id, today);
  const m = await getMind(user.id, today);
  return (
    <MindBoard
      today={today}
      books={m.books.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        shelf: b.shelf ?? "other",
        kind: b.kind,
        status: b.status,
        note: b.note,
        pages: b.pages,
        page: b.page,
        startedOn: b.startedOn,
        doneOn: b.doneOn,
        takeaway: b.takeaway,
        rating: b.rating,
      }))}
      logs={m.logs.map((l) => ({
        day: l.day,
        bookId: l.bookId,
        pages: l.pages,
      }))}
      notes={m.notes.map((n) => ({
        id: n.id,
        bookId: n.bookId,
        kind: n.kind,
        text: n.text,
        page: n.page,
        day: n.day,
        endedOn: n.endedOn,
      }))}
      checks={m.checks}
    />
  );
}
