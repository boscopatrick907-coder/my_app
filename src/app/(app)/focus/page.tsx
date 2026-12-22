import type { Metadata } from "next";
import { FocusBoard } from "./focus-board";

export const metadata: Metadata = { title: "Focus" };

export default function FocusPage() {
  return <FocusBoard />;
}
