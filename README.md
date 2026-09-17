# Personal Growth OS / Your next chapter

A private, responsive lifetime activity, program, goal, project, and review system. The original 60-day discipline dashboard remains available as Program #1.

The exact challenge runs **September 13–November 11, 2026**. Foundation covers days 1–14, Build days 15–35, and Performance days 36–60. All initial progress is zero.

## Run locally

Requires Node.js 20.9 or later.

```powershell
npm install
npm run db:setup
npm run db:growth
npm run dev
```

Open <http://127.0.0.1:3000>. Sign in with `APP_PASSWORD` from your local `.env.local`. The provided Neon connection and a generated workspace password/session secret have already been saved there. The database has already been initialized.

For a production build:

```powershell
npm run build
npm start
```

The growth migration is additive and idempotent. It records pre/post counts and SHA-256 hashes for every original table and rolls back if any original row changes. Run `npm run db:verify-growth` at any time to compare the live original tables against the migration baseline.

The local scripts bind to loopback. For hosting, use the platform's normal Next.js runtime or `next start --hostname 0.0.0.0`, with the same environment variables. Production requires `APP_PASSWORD`; no anonymous production access is enabled. Use HTTPS when hosting.

## Environment

Copy `.env.example` to `.env.local` for a fresh installation:

| Variable          | Purpose                                                                          |
| ----------------- | -------------------------------------------------------------------------------- |
| `DATABASE_URL`    | Server-only Neon PostgreSQL connection. TLS certificate verification is enabled. |
| `APP_PASSWORD`    | Personal workspace password. Required in production.                             |
| `SESSION_SECRET`  | Long random signing secret for seven-day HTTP-only sessions.                     |
| `DATABASE_SCHEMA` | Optional isolated schema; defaults to `sixty`. Used for integration tests.       |

Environment files are gitignored. No database credentials are passed to the browser. This is a single-owner application; it uses a personal password rather than Supabase Auth because the supplied database is Neon.

## Implemented

- Configurable Activity Library with free-text names, life areas, 12 generic tracking formats, schedules, thresholds, quick-add buttons, archive/restore, duplication, history, and reusable templates.
- Effective-dated, append-only activity rules. Entries capture their rule snapshot, so future changes never recalculate older days.
- Lifetime Today, calendar, paginated history, period analytics, goal pace/projections, project milestones/tasks/work sessions, and weekly/monthly/program reviews.
- Program builder with optional phases, reusable activities, program-specific rules, goals, projects, completion/archiving, and a clean continuation after Day 60.
- Owner-scoped tables with forced PostgreSQL RLS and a restricted runtime role. The browser receives no database credentials.

- Overview with honest empty states, five progress rings, weighted momentum, weekly bars, progress chart, EPS mission card, streaks, rankings, milestones, and a horizontally scrollable 60-day matrix.
- Daily check-in with individual prayers, counters, overnight sleep duration, discreet self-control logging, EPS completion, Quran pages, and digital product minutes.
- Calendar and phase previews, including early-access, optional, required, completed-program, and future statuses. Future completion writes are rejected by the server.
- All 70 EPS lessons: categories, search, filters, title/notes/date editing, completion/undo, study hours, pace, forecast, and completion state.
- Product milestones from idea to launch, focused time, progress percentage, and streaks.
- Sport, Coursera, web project, and optional accounting session creation, editing, and deletion.
- Analytics, a printable transformation report, and persisted weekly reflections.
- Editable preferences, rule snapshots, dark/light themes, discreet labels, calendar week boundaries, in-app reminders, and JSON export.
- Optimistic updates with serialized saves, visible errors, server reconciliation, and protection against losing pending writes during navigation away.
- Mobile bottom navigation, keyboard focus styles, accessible form names, and reduced-motion support.

## Rules and deliberate choices

- Dates use Morocco's **Africa/Casablanca** timezone and calendar-day arithmetic, so each challenge day opens at local midnight.
- Daily minimum and target scores are separate counts of achieved active requirements. Habits are shown in priority order; scores use the brief's explicit count-based formula.
- The 08:00–09:00 morning routine becomes required on Day 15, alongside Quran and digital product work. Phase 1 has five daily requirements; Phase 2 has eight until EPS is completed.
- Sport and Coursera are weekly quotas. An open week is never classified as missed. The initial and final partial calendar weeks retain the configured weekly quota, but stay open through their last challenge day.
- All future-phase habits support bonus logging from Day 1. Web projects and Accounting remain optional after Day 36. Bonus and optional work never enter core minimum or target scores or rescue an incomplete core day.
- Sport and Coursera count only sessions on or after Day 36 toward official weekly requirements, including the transition week. Earlier sessions remain in totals as bonus effort.
- Official daily streaks start at activation. Bonus summaries count daily habit entries and individual sessions; duration totals use recorded minutes only. Morning Routine has an optional `morningRoutineLogged` flag in the existing daily JSON so sleep logging alone does not manufacture bonus effort.
- EPS completion writes lock the challenge row, so concurrent requests cannot log more than two lessons per day. Once complete, EPS disappears from future required days. If just one video remains, completing it satisfies that day's EPS target.
- Every logged date captures its applicable habit rules. Later target changes affect unlogged dates; prior snapshots stay intact. The start date locks once activity, a milestone, or a reflection has been saved.
- Settings use an explicit save action. Habit edits save immediately; numeric fields and reflection text save on blur or Enter, with visible save status.
- Extra work never increases future targets. Sleeping longer than eight hours is not penalized.
- Current streaks allow today to remain unfinished without losing yesterday's chain. Missed past dates break the chain; inactive dates do not.
- Notifications are in-app reminders. Scheduled push/email reminders, offline sync, and multi-user accounts are optional future enhancements.

## Architecture

| Path                                                                   | Responsibility                                            |
| ---------------------------------------------------------------------- | --------------------------------------------------------- |
| `src/config/challenge.ts`, `src/config/habits.ts`                      | Exact phases, dates, priorities, and defaults             |
| `src/lib/dates.ts`                                                     | Date arithmetic, phase detection, weeks, overnight sleep  |
| `src/lib/habit-state.ts`, `src/lib/scoring.ts`, `src/lib/analytics.ts` | Achievements, scoring, streaks, totals, EPS projections   |
| `src/lib/db.ts`, `src/lib/auth.ts`, `src/lib/validation.ts`            | Server persistence, sessions, input validation            |
| `src/app/api/`                                                         | Authenticated read/write endpoints and transactions       |
| `src/components/provider.tsx`                                          | Client state, serialized optimistic saves, error recovery |
| `src/components/dashboard.tsx`, `src/components/charts.tsx`            | Dashboard cards and visualizations                        |
| `src/components/habits.tsx`, `src/components/pages/`                   | Logging controls and dedicated pages                      |
| `database/schema.sql`, `scripts/setup-db.ts`                           | Namespaced relational schema and idempotent seed          |
| `tests/`                                                               | Rule, browser, and isolated persistence verification      |

The schema uses relational tables for the challenge, phases, habits, dated logs, EPS lessons, activity sessions, product milestones, and weekly reviews. Daily values and rule snapshots use typed JSONB. Scores, streaks, and automatic milestones are derived from source records to avoid stale duplicate totals. No database setup is required beyond `npm run db:setup`; seed operations preserve existing progress.

## Verification

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser tests expect the app running on port 3000 and the original upcoming challenge date. They check all routes, authentication, future-date guards, persisted settings, and mobile layout. Date-specific tests are written against the September 12, 2026 starting state; domain tests explicitly cover every phase boundary.

For isolated persistence tests, initialize and start a separate schema/server:

```powershell
$env:DATABASE_SCHEMA='sixty_integration'
$env:TEST_START_DATE='2026-08-03'
npm run db:setup
node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3001
```

In a second terminal:

```powershell
npx tsx --env-file=.env.local scripts/test-integration.ts
npx playwright test --config playwright.integration.config.ts
```

These fixtures use a separate schema and test start date. The integration script resets only `sixty_integration`, checks CRUD, concurrent EPS limits, rule snapshots, phase guards, and deletion. The personal `sixty` schema remains untouched. Screenshots are saved under `artifacts/`.

## Bonus feature verification

Run `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build`.
The bonus domain suite covers cases A-J, phase boundaries, historical rules,
EPS retirement, early streak exclusion, optional work, and both week starts.

For real API/browser coverage, use an isolated schema (never the personal one).
In PowerShell, set `$env:DATABASE_SCHEMA='sixty_bonus_test'` and
`$env:TEST_START_DATE='2026-07-17'`, then run `npm run db:setup`.
After a production build, run `npm run start -- --port 3002` with that schema,
and `npx playwright test --config playwright.bonus.config.ts` in another terminal.
The suite checks the fixture start date before writes; its dates must be in the past.
Screenshots are saved under `artifacts/bonus-*`.

The lifetime upgrade uses `database/migrations/001_growth.sql`. Existing challenge
tables stay authoritative and unchanged; a read adapter exposes them through the
new activity, goal, project, calendar, analytics, and history views. See
`docs/growth-migration.md` and the verification JSON under `artifacts/`.
