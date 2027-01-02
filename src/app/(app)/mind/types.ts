export type BookView = {
  id: string;
  title: string;
  author: string;
  shelf: string;
  kind: string;
  status: string;
  note: string;
  pages: number | null;
  page: number;
  startedOn: string | null;
  doneOn: string | null;
  takeaway: string;
  rating: number | null;
};
export type NoteView = {
  id: string;
  bookId: string;
  kind: string;
  text: string;
  page: number | null;
  day: string;
  endedOn: string | null;
};
export type LogView = { day: string; bookId: string; pages: number };
