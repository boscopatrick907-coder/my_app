export type LogView = {
  id: string;
  day: string;
  kind: string;
  session: string;
  rounds: number | null;
  minutes: number | null;
  meters: number | null;
  pushups: number | null;
  feel: string;
};
export type TestView = {
  id: string;
  day: string;
  pushups: number | null;
  plankSec: number | null;
  squats: number | null;
  runMin: number | null;
  weightKg: number | null;
};
export type GroomView = {
  id: string;
  title: string;
  everyDays: number;
  lastDone: string | null;
};
export type ItemView = {
  id: string;
  list: string;
  category: string;
  name: string;
  status: string;
  priceFcfa: number | null;
};
