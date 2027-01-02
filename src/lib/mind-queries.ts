import "server-only";
import { and, asc, desc, eq, gte, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  book,
  bookNote,
  practiceCheck,
  readingLog,
  routineBlock,
} from "@/db/schema";
import { addDays } from "./dates";
import { pickForDay } from "./mind";

export async function getMind(userId: string, today: string) {
  const from = addDays(today, -89);
  const [books, logs, notes, checks] = await Promise.all([
    db
      .select()
      .from(book)
      .where(eq(book.userId, userId))
      .orderBy(asc(book.position), asc(book.createdAt)),
    db
      .select({
        day: readingLog.day,
        bookId: readingLog.bookId,
        pages: readingLog.pages,
        toPage: readingLog.toPage,
      })
      .from(readingLog)
      .where(and(eq(readingLog.userId, userId), gte(readingLog.day, from)))
      .orderBy(desc(readingLog.day)),
    db
      .select()
      .from(bookNote)
      .where(eq(bookNote.userId, userId))
      .orderBy(desc(bookNote.day), desc(bookNote.createdAt)),
    db
      .select({ noteId: practiceCheck.noteId, day: practiceCheck.day })
      .from(practiceCheck)
      .where(
        and(
          eq(practiceCheck.userId, userId),
          gte(practiceCheck.day, addDays(today, -27)),
        ),
      ),
  ]);
  return { books, logs, notes, checks };
}

/** What the Today page needs: the book, tonight's target page, the active practice and an idea to reread. */
export async function getReadingToday(userId: string, day: string) {
  const [[current], practices, ideas, [todayLog], blocks] = await Promise.all([
    db
      .select({
        id: book.id,
        title: book.title,
        page: book.page,
        pages: book.pages,
      })
      .from(book)
      .where(
        and(
          eq(book.userId, userId),
          eq(book.status, "reading"),
          eq(book.kind, "book"),
        ),
      )
      .limit(1),
    db
      .select({ id: bookNote.id, text: bookNote.text, bookTitle: book.title })
      .from(bookNote)
      .innerJoin(book, eq(book.id, bookNote.bookId))
      .where(
        and(
          eq(bookNote.userId, userId),
          eq(bookNote.kind, "practice"),
          isNull(bookNote.endedOn),
        ),
      )
      .orderBy(desc(bookNote.createdAt)),
    db
      .select({
        text: bookNote.text,
        kind: bookNote.kind,
        bookTitle: book.title,
        day: bookNote.day,
      })
      .from(bookNote)
      .innerJoin(book, eq(book.id, bookNote.bookId))
      .where(and(eq(bookNote.userId, userId), eq(bookNote.kind, "idea")))
      .union(
        db
          .select({
            text: bookNote.text,
            kind: bookNote.kind,
            bookTitle: book.title,
            day: bookNote.day,
          })
          .from(bookNote)
          .innerJoin(book, eq(book.id, bookNote.bookId))
          .where(and(eq(bookNote.userId, userId), eq(bookNote.kind, "quote"))),
      ),
    db
      .select({ pages: readingLog.pages, toPage: readingLog.toPage })
      .from(readingLog)
      .where(and(eq(readingLog.userId, userId), eq(readingLog.day, day))),
    db
      .select({ id: routineBlock.id, title: routineBlock.title })
      .from(routineBlock)
      .where(eq(routineBlock.userId, userId)),
  ]);
  const practice = practices[0] ?? null;
  const practiceDays = practice
    ? (
        await db
          .select({ day: practiceCheck.day })
          .from(practiceCheck)
          .where(
            and(
              eq(practiceCheck.noteId, practice.id),
              gte(practiceCheck.day, addDays(day, -6)),
            ),
          )
      )
        .map((r) => r.day)
        .filter((d) => d <= day)
    : [];
  // Notes written today are still fresh; reread older ones.
  const older = ideas
    .filter((i) => i.day < day)
    .sort((a, b) => (a.day + a.text).localeCompare(b.day + b.text));
  return {
    book: current ?? null,
    readToday: todayLog ?? null,
    practice: practice ? { ...practice, days: practiceDays } : null,
    idea: pickForDay(older, day),
    readingBlocks: blocks
      .filter((b) => b.title === "Mind reading" || b.title === "Long read")
      .map((b) => b.id),
  };
}
