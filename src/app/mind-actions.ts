"use server";

import { and, eq, isNull, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  book,
  bookNote,
  checkin,
  practiceCheck,
  readingLog,
  routineBlock,
} from "@/db/schema";
import { isDay, nowIn, weekdayIndex } from "@/lib/dates";
import { SHELF_IDS } from "@/lib/mind";
import { fail, run } from "@/lib/run-action";
import { getTz } from "@/lib/session";

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Invalid date.");

async function today() {
  return nowIn(await getTz()).day;
}

async function ownBook(userId: string, id: string) {
  uuid.parse(id);
  const [b] = await db
    .select()
    .from(book)
    .where(and(eq(book.id, id), eq(book.userId, userId)));
  return b ?? null;
}

const bookInput = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Give the book a title.")
    .max(200, "That title is too long."),
  author: z.string().trim().max(120),
  shelf: z.enum(SHELF_IDS as [string, ...string[]]),
  pages: z.number().int().min(1).max(5000).nullable(),
  note: z.string().trim().max(300),
});

export async function addLibraryBook(input: z.input<typeof bookInput>) {
  return run(async (userId) => {
    const b = bookInput.parse(input);
    const [{ last }] = await db
      .select({ last: max(book.position) })
      .from(book)
      .where(eq(book.userId, userId));
    await db
      .insert(book)
      .values({
        ...b,
        userId,
        area: "mind",
        kind: "book",
        position: (last ?? 0) + 1,
      });
  });
}

export async function editLibraryBook(
  id: string,
  input: z.input<typeof bookInput>,
) {
  return run(async (userId) => {
    const b = bookInput.parse(input);
    const cur = await ownBook(userId, id);
    if (!cur) return fail("That book is no longer in your library.");
    if (b.pages !== null && cur.page > b.pages)
      return fail(`You're already on page ${cur.page}.`);
    await db.update(book).set(b).where(eq(book.id, id));
  });
}

/** Starts a book: the one you were reading goes back to the top of the list. */
export async function startBook(id: string, pages: number | null) {
  return run(async (userId) => {
    const cur = await ownBook(userId, id);
    if (!cur) return fail("That book is no longer in your library.");
    const p = z
      .number()
      .int()
      .min(1, "How many pages does it have?")
      .max(5000)
      .nullable()
      .parse(pages);
    const d = await today();
    await db.transaction(async (tx) => {
      await tx
        .update(book)
        .set({ status: "todo", position: -1 })
        .where(
          and(
            eq(book.userId, userId),
            eq(book.status, "reading"),
            eq(book.kind, "book"),
          ),
        );
      await tx
        .update(book)
        .set({
          status: "reading",
          startedOn: cur.startedOn ?? d,
          pages: p ?? cur.pages,
          doneOn: null,
        })
        .where(eq(book.id, id));
    });
  });
}

/** Moves a book up or down the reading order. */
export async function moveBook(id: string, dir: -1 | 1) {
  return run(async (userId) => {
    const cur = await ownBook(userId, id);
    if (!cur) return fail("That book is no longer in your library.");
    const list = await db
      .select({ id: book.id, position: book.position, status: book.status })
      .from(book)
      .where(and(eq(book.userId, userId), eq(book.status, "todo")))
      .orderBy(book.position, book.createdAt);
    const i = list.findIndex((b) => b.id === id);
    const j = i + dir;
    if (i === -1 || j < 0 || j >= list.length) return;
    const order = list.map((b) => b.id);
    [order[i], order[j]] = [order[j], order[i]];
    await db.transaction(async (tx) => {
      for (const [k, bid] of order.entries())
        await tx.update(book).set({ position: k }).where(eq(book.id, bid));
    });
  });
}

/**
 * "I'm on page N" for the book you're reading. Logs today's pages, ticks
 * tonight's reading block with them, and finishes the book on its last page.
 */
export async function logPage(bookId: string, toPage: number, on?: string) {
  return run(async (userId) => {
    const cur = await ownBook(userId, bookId);
    if (!cur) return fail("That book is no longer in your library.");
    const d = on ? day.parse(on) : await today();
    if (d > (await today()))
      return fail("You can't log pages for a day that hasn't come yet.");
    const max = cur.pages ?? 5000;
    const to = z
      .number()
      .int()
      .min(0)
      .max(max, `This book has ${max} pages.`)
      .parse(toPage);
    const [prev] = await db
      .select({ toPage: readingLog.toPage, pages: readingLog.pages })
      .from(readingLog)
      .where(
        and(
          eq(readingLog.userId, userId),
          eq(readingLog.bookId, bookId),
          eq(readingLog.day, d),
        ),
      );
    // The page you started today on: before any log of today.
    const startedAt = prev ? prev.toPage - prev.pages : cur.page;
    if (to < startedAt) return fail(`You were already on page ${startedAt}.`);
    const pages = to - startedAt;
    await db.transaction(async (tx) => {
      if (pages === 0) {
        await tx
          .delete(readingLog)
          .where(
            and(
              eq(readingLog.userId, userId),
              eq(readingLog.bookId, bookId),
              eq(readingLog.day, d),
            ),
          );
      } else {
        await tx
          .insert(readingLog)
          .values({ userId, bookId, day: d, toPage: to, pages })
          .onConflictDoUpdate({
            target: [readingLog.userId, readingLog.bookId, readingLog.day],
            set: { toPage: to, pages },
          });
      }
      const finished = cur.pages !== null && to >= cur.pages;
      await tx
        .update(book)
        .set({
          page: to,
          ...(finished ? { status: "done", doneOn: d } : {}),
          startedOn: cur.startedOn ?? d,
        })
        .where(eq(book.id, bookId));
      // Tick the reading block of that day with the pages read.
      const w = weekdayIndex(d);
      const blocks = await tx
        .select({
          id: routineBlock.id,
          title: routineBlock.title,
          days: routineBlock.days,
        })
        .from(routineBlock)
        .where(eq(routineBlock.userId, userId));
      const block =
        blocks.find((b) => b.title === "Mind reading" && b.days & (1 << w)) ??
        blocks.find((b) => b.title === "Long read" && b.days & (1 << w));
      if (block) {
        if (pages > 0) {
          await tx
            .insert(checkin)
            .values({ userId, blockId: block.id, day: d, value: pages })
            .onConflictDoUpdate({
              target: [checkin.userId, checkin.blockId, checkin.day],
              set: { value: pages },
            });
        } else {
          await tx
            .delete(checkin)
            .where(
              and(
                eq(checkin.userId, userId),
                eq(checkin.blockId, block.id),
                eq(checkin.day, d),
              ),
            );
        }
      }
    });
  });
}

const finishInput = z.object({
  takeaway: z.string().trim().max(500),
  rating: z.number().int().min(1).max(5).nullable(),
});

export async function finishBook(
  id: string,
  input: z.input<typeof finishInput>,
) {
  return run(async (userId) => {
    const cur = await ownBook(userId, id);
    if (!cur) return fail("That book is no longer in your library.");
    const f = finishInput.parse(input);
    const d = await today();
    await db
      .update(book)
      .set({
        ...f,
        status: "done",
        doneOn: cur.doneOn ?? d,
        page: cur.pages ?? cur.page,
      })
      .where(eq(book.id, id));
  });
}

export async function setBookBack(id: string) {
  return run(async (userId) => {
    const cur = await ownBook(userId, id);
    if (!cur) return fail("That book is no longer in your library.");
    await db
      .update(book)
      .set({ status: "todo", doneOn: null })
      .where(eq(book.id, id));
  });
}

export async function removeBook(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(book).where(and(eq(book.id, id), eq(book.userId, userId)));
  });
}

/* ---------- notes and practice ---------- */

const noteInput = z.object({
  kind: z.enum(["idea", "quote", "practice"]),
  text: z
    .string()
    .trim()
    .min(1, "Write the note first.")
    .max(500, "Keep it under 500 characters."),
  page: z.number().int().min(0).max(5000).nullable(),
});

export async function addNote(
  bookId: string,
  input: z.input<typeof noteInput>,
) {
  return run(async (userId) => {
    const cur = await ownBook(userId, bookId);
    if (!cur) return fail("That book is no longer in your library.");
    const n = noteInput.parse(input);
    const d = await today();
    if (n.kind === "practice") {
      const active = await db
        .select({ id: bookNote.id })
        .from(bookNote)
        .where(
          and(
            eq(bookNote.userId, userId),
            eq(bookNote.kind, "practice"),
            isNull(bookNote.endedOn),
          ),
        );
      if (active.length >= 2)
        return fail(
          "You already practise two things. Finish one before adding another.",
        );
    }
    await db.insert(bookNote).values({ ...n, userId, bookId, day: d });
  });
}

export async function deleteNote(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(bookNote)
      .where(and(eq(bookNote.id, id), eq(bookNote.userId, userId)));
  });
}

/** Marks a practice done (or not) for a day. */
export async function setPracticeDone(
  noteId: string,
  d: string,
  done: boolean,
) {
  return run(async (userId) => {
    uuid.parse(noteId);
    const on = day.parse(d);
    if (on > (await today())) return fail("That day hasn't come yet.");
    const [n] = await db
      .select({ id: bookNote.id, kind: bookNote.kind })
      .from(bookNote)
      .where(and(eq(bookNote.id, noteId), eq(bookNote.userId, userId)));
    if (!n || n.kind !== "practice")
      return fail("That practice is no longer there.");
    if (done)
      await db
        .insert(practiceCheck)
        .values({ userId, noteId, day: on })
        .onConflictDoNothing();
    else
      await db
        .delete(practiceCheck)
        .where(
          and(eq(practiceCheck.noteId, noteId), eq(practiceCheck.day, on)),
        );
  });
}

/** It's a habit now, or it didn't fit: either way it stops showing on Today. */
export async function endPractice(noteId: string) {
  return run(async (userId) => {
    uuid.parse(noteId);
    const d = await today();
    await db
      .update(bookNote)
      .set({ endedOn: d })
      .where(
        and(
          eq(bookNote.id, noteId),
          eq(bookNote.userId, userId),
          eq(bookNote.kind, "practice"),
        ),
      );
  });
}
