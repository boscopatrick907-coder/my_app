import type { PathCourse } from "@/lib/mission";

export type Block = {
  id: string;
  title: string;
  startMin: number;
  endMin: number;
  days: number;
};
export type Course = PathCourse;
export type Project = {
  id: string;
  name: string;
  pitch: string;
  next: string;
  url: string;
  stage: number;
  status: string;
};
export type Ship = { projectId: string; day: string; note: string };
export type App = {
  id: string;
  company: string;
  role: string;
  url: string;
  appliedOn: string;
  status: string;
  followedUpOn: string | null;
  note: string;
};
export type Line = { day: string; line: string };
export type Github = {
  login: string;
  reachable: boolean;
  lastPush: string | null;
};
