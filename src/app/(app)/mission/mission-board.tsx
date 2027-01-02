"use client";

import { Tabs } from "@/components/tabs";
import { formatTime, weekdayIndex } from "@/lib/dates";
import { lessonsFor, singular } from "@/lib/mission";
import { APPLICATION_GOAL, APPLICATIONS_PER_WEEK } from "@/lib/plan";
import { ApplyTab } from "./apply-tab";
import { BuildTab } from "./build-tab";
import { LearnTab } from "./learn-tab";
import styles from "./mission.module.css";
import type { App, Block, Course, Github, Line, Project, Ship } from "./types";

export function MissionBoard(props: {
  today: string;
  week: string;
  weekDays: string[];
  blocks: Block[];
  courses: Course[];
  projects: Project[];
  ships: Ship[];
  apps: App[];
  lines: Line[];
  github: Github;
}) {
  const { today, week, blocks, courses, projects, apps } = props;
  const lessons = lessonsFor(courses, today);
  const todays = blocks
    .filter(
      (b) => lessons.has(b.id) && (b.days & (1 << weekdayIndex(today))) !== 0,
    )
    .map((b) => ({ block: b, course: lessons.get(b.id)! }));
  const active = projects.find((p) => p.status === "active") ?? null;
  const thisWeek = apps.filter((a) => a.appliedOn >= week).length;
  const coursesLeft = courses.filter((c) => c.done < c.total).length;
  const activeProjects = projects.filter((p) => p.status === "active").length;

  return (
    <>
      <header className={styles.head}>
        <h1 className="display">Mission</h1>
        <p>Learn every morning, build every evening, apply every week.</p>
      </header>

      <section className={styles.today} aria-label="Today">
        {todays.length ? (
          todays.map(({ block, course }) => (
            <a key={block.id} href="#learn" className={styles.todayCard}>
              <small className="num">
                {formatTime(block.startMin)} {block.title}
              </small>
              <b>{course.title}</b>
              <span className="num">
                {singular(course.unit)}{" "}
                {Math.min(course.done + 1, course.total)} of {course.total}
              </span>
            </a>
          ))
        ) : (
          <a href="#learn" className={styles.todayCard}>
            <small>Today&apos;s lesson</small>
            <b>{coursesLeft ? "No lesson today" : "Learning path finished"}</b>
            <span>
              {coursesLeft
                ? "Rest, or catch up on the path"
                : "Add the next course"}
            </span>
          </a>
        )}
        <a href="#build" className={styles.todayCard}>
          <small>Building</small>
          <b>{active ? active.name : "No active project"}</b>
          <span>
            {active?.next
              ? `Next: ${active.next}`
              : "Add a project and its next milestone"}
          </span>
        </a>
        <a href="#apply" className={styles.todayCard}>
          <small>Applications</small>
          <b className="num">
            {thisWeek} of {APPLICATIONS_PER_WEEK} this week
          </b>
          <span className="num">
            {apps.length} of {APPLICATION_GOAL} sent in total
          </span>
        </a>
      </section>

      <Tabs
        label="Mission"
        tabs={[
          {
            id: "learn",
            label: "Learn",
            count: String(coursesLeft),
            content: (
              <LearnTab
                today={today}
                weekDays={props.weekDays}
                blocks={blocks}
                courses={courses}
                projects={projects}
                lines={props.lines}
              />
            ),
          },
          {
            id: "build",
            label: "Build",
            count: String(activeProjects),
            content: (
              <BuildTab
                today={today}
                week={week}
                projects={projects}
                ships={props.ships}
                github={props.github}
              />
            ),
          },
          {
            id: "apply",
            label: "Apply",
            count: String(apps.length),
            content: <ApplyTab today={today} week={week} apps={apps} />,
          },
        ]}
      />
    </>
  );
}
