# ma_app

A daily timetable, goal tracker and dashboard in one app. You tick each block of your day as you do it. Goals linked to those blocks update on their own, and the dashboard shows where your week goes.

## What it does

- **Today**: the day's timetable in order, with the current block marked. Tick blocks and log numbers such as pages read or push-ups. The sky's sun rises as the day fills up. You can also go back and fill in past days.
- **Dashboard**: three donut charts, a 14-day completion chart and a 12-week calendar.
  - The donuts show today by area, planned hours per week by area, and effort over the last 30 days.
  - It also shows your run of good days (80% or more of the timetable ticked) and progress on every goal.
- **Goals**: goals with a due date, measures and next steps.
  - A measure can be a number you update yourself.
  - It can also update itself: it counts the days you tick a block, adds up what you log on a block, or counts good days.
- **Timetable**: add, edit and delete blocks, with times, days of the week, life area, and an optional number to log.

### Life plan

- **Eight life areas, four levels each** (Foundation, Consistent, Strong, Mastery). An area moves up only after its level is met 4 Sundays in a row.
- **Daily minimums and weekly habits** on Today, grouped by area with this month's two focus areas first. "Never miss twice" flags a minimum missed on its last due day, and turns red after two. Minimums linked to a timetable block tick both at once.
- **Morning code** to reread, **yesterday's top task**, and a **3-line evening journal**.
- **Sunday review** at `/plan/review`: score each area 1 to 10, mark the level met, give the lowest area one extra action, plan the week, and see an 8-week score heatmap. On the last Sunday of the month: move areas up, pick two focus areas, write one sentence.
- **Money** at `/money`: log money spent, received and saved in FCFA, saving rate against 10%, and a monthly budget.
- **Your own words**: every area has a "who I'm becoming" line and four levels you can rewrite, or reset to the plan's.
- **Reading**: 12 books in order, plus articles, papers and talks with links. Save one takeaway when you finish each.

### Design

"Ndop at night", after the indigo royal cloth of the Cameroon Grassfields: white geometric motifs on deep indigo, brass for every kept promise, camwood red for the block happening now. Dark is the only theme. Today's header is a strip of motifs, one per timetable block, that fill in brass as you tick them; the dashboard shows twelve weeks of days as lozenges. Type: Anybody (display, variable width) and Hanken Grotesk. Chart colours are Grassfields hues (bead blue, brass, river blue, camwood red, plum, palm green) in a fixed order, checked for colour-blind separation against the card colour.


## Android app and focus blocker

`android/` is a small Kotlin app (no libraries, about 40 KB): the live site in a WebView, plus a focus
blocker. During timetable blocks marked **Focus time**, or a "Focus now" session, a foreground
service (`GuardService`) checks the app in front once a second with Usage access and covers the
apps you chose with a block screen ("Display over other apps"). A 30-second wait gives a 5-minute
pass. It does not use Accessibility: Play Protect blocks downloaded apps that ask for it.

Apps can also get a **daily limit** (Chrome 1 hour and WhatsApp 30 minutes by default, set on
the phone in `Focus.ensureDefaults`). After the limit, an app stays closed until midnight. A
messaging app (WhatsApp) instead lets calls through (recognised by the call screen's class name),
opens by itself during chosen timetable blocks (Replies, Business), and allows three quick
5-minute opens a day. The rules live in `Rules.kt` and are unit-tested in `RulesTest.kt`.
`/api/focus` returns the whole timetable as `routine` for the open blocks.

- `GET /api/focus` gives the signed-in user's focus blocks; the app copies them on open and every 3 hours.
- The Focus page (`/focus`) talks to the phone through `window.MaAndroid` (see `Bridge.kt`), and offers
  the APK download in a browser.
- Build: `cd android && ./gradlew testReleaseUnitTest assembleRelease`, then copy
  `app/build/outputs/apk/release/app-release.apk` to `public/download/ma_app.apk` and raise `versionCode`
  in `public/download/version.json` to match: the app shows an **Update** button when that number is newer than its own. Signing reads
  `android/keystore.properties`, which is not in the repo; keep the key safe, since updates must be signed with it.

## Install it on your phone

ma_app is a progressive web app: it installs from the browser and then opens like any other app, full screen, with its own icon.

- **Android (Chrome):** open the site, tap **Install app** at the top (or **⋮ → Install app**).
- **iPhone (Safari):** tap **Share → Add to Home Screen**.

The service worker (`public/sw.js`) keeps the build files on the phone so it opens fast, and shows `public/offline.html` when there is no connection. Pages and ticks always come from the server.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, Cache Components, Server Actions, `proxy.ts`)
- PostgreSQL with [Drizzle ORM](https://orm.drizzle.team): [Neon](https://neon.com) in production
- [Better Auth](https://better-auth.com) for email and password sign-in, with sessions stored in Postgres
- Hand-built SVG charts, using a colour-blind-safe palette in light and dark mode
- Deployed on [Vercel](https://vercel.com)

## Run it locally

You need Node.js 22 or newer and a PostgreSQL database.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the values. For `BETTER_AUTH_SECRET`, use a long random string, for example the output of `openssl rand -base64 32`.

   ```bash
   cp .env.example .env.local
   ```

3. Create the tables, then start the app:

   ```bash
   npm run db:migrate
   npm run dev
   ```

Open http://localhost:3000 and create an account. New accounts start with a sample timetable that you can edit.

## Project layout

| Path | What's there |
| --- | --- |
| `src/app/(app)/` | Signed-in pages: today, dashboard, goals, routine (the timetable) |
| `src/app/(auth)/` | Sign-in and sign-up |
| `src/app/actions.ts` | Every write, as Server Actions, validated with Zod and scoped to the signed-in user |
| `src/lib/queries.ts` | Reads: a day's timetable, history and streaks, goals with measures worked out from check-ins |
| `src/db/schema.ts` | Database tables |
| `drizzle/` | SQL migrations, applied before each production build |

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Apply migrations, then build for production |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run db:generate` | Write a new migration after changing `src/db/schema.ts` |
