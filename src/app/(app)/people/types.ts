export type PersonView = {
  id: string;
  name: string;
  circle: string;
  everyDays: number | null;
  lastContact: string | null;
  birthday: string | null;
  notes: string;
  askNext: string;
};
export type ContactView = {
  id: string;
  personId: string | null;
  day: string;
  kind: string;
  note: string;
};
export type ChallengeView = {
  id: string;
  day: string;
  challenge: string;
  note: string;
  feel: string;
};
