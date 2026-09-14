# Bonus / Early Access implementation

Future-phase habits can be logged from Day 1. Required habits alone determine
core minimum and target scores; extra effort is displayed separately.

## Modified files

- `src/config/habits.ts`: early-access and required-after-activation configuration.
- `src/lib/types.ts`: habit configuration fields and an optional explicit morning-log flag.
- `src/lib/validation.ts`: validates the morning-log flag in existing daily JSON.
- `src/lib/scoring.ts`: required-only scoring, official weekly quotas, bonus summaries, matrix states.
- `src/lib/analytics.ts`: official streak eligibility, bonus aggregates, accounting duration totals.
- `src/app/api/track/route.ts`: accepts early daily/session/product activity while retaining date guards.
- `src/components/habits.tsx`: reusable daily inputs and usable bonus/session cards.
- `src/components/dashboard.tsx`: extra effort card and phase-aware matrix/streak displays.
- `src/components/pages/today.tsx`: core habits, core completion, then extra effort.
- `src/components/pages/activities.tsx`: early session creation/editing and historical state labels.
- `src/components/pages/product.tsx`: early work and milestones, separate early-time analytics.
- `src/components/pages/analytics.tsx`: lifetime totals, early/official breakdowns, early activity days.
- `src/components/pages/phases.tsx`: core phase metrics and separate phase bonus effort.
- `src/components/pages/reviews.tsx`: weekly extra effort and required habit rankings.
- `src/app/globals.css`: muted violet bonus styling and distinct matrix states.
- `tests/domain.test.ts`: updated Morning Routine requirements; shared fixture extracted.
- `scripts/test-integration.ts`: replaces obsolete early-Quran rejection with bonus scoring assertions.
- `README.md`: current rules and isolated browser-test instructions.

## New files

- `src/lib/habit-state.ts`: centralized required/optional/bonus/completed/unavailable state logic.
- `src/components/bonus-summary.tsx`: daily, weekly, phase, and journey extra-effort summaries.
- `tests/fixture.ts`: shared domain fixture.
- `tests/bonus.test.ts`: bonus, historical, scoring, streak, and matrix regression tests.
- `tests/bonus-browser/bonus.spec.ts`: real API persistence and desktop/mobile browser coverage.
- `playwright.bonus.config.ts`: isolated browser suite on port 3002.
- `artifacts/bonus-implementation.md`: these notes.
- `artifacts/bonus-phase1-desktop.png`, `artifacts/bonus-phase1-mobile.png`,
  `artifacts/bonus-phase2-desktop.png`, `artifacts/bonus-phase3-desktop.png`: browser screenshots.

## Rules and persistence

- Phase 1 has five daily requirements. Day 15 adds Quran, Morning Routine,
  and Digital Product. EPS retires from the denominator after its completion day.
- Bonus/optional activity affects neither score denominator nor missing required
  activity. Core percentages remain capped at 100%.
- Sport/Coursera officially count only sessions dated on or after Day 36.
  Initial partial weeks retain the existing configured quota; both week starts are tested.
- Web Projects and Accounting remain optional after activation.
- Official daily streaks start at activation. Earlier activity stays bonus historically.
- Sleep and Morning Routine share wake time. Explicit early Morning Routine logging
  sets `morningRoutineLogged` in existing daily JSON, so sleep alone adds no bonus.
- Saved rule snapshots, existing logs, and session history are preserved.
- No database schema migration is needed. `npm run db:setup` was run successfully
  to refresh the existing stored habit definitions without resetting progress.

## Validation

- `npm test`: **40 passed**, including requested cases A-J and existing domain tests.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `npx playwright test --config playwright.bonus.config.ts`: **3 passed**.
- `git diff --check`: passed.

Browser checks used only `sixty_bonus_test`, with a separate past-dated challenge.
They verified reload persistence, early pages/product time/sport/Coursera logging,
all four early session types, session editing, missing EPS remaining at 80%, core
completion, automatic phase transitions, weekly activation filtering, optional
Phase 3 work, historical matrix entries, saved rule snapshots, date guards, report
pages, and mobile overflow. Desktop Phase 1/2/3 and mobile screenshots were inspected.
The isolated test server has been stopped. The test schema remains available for reruns.

No environment or database action is required. Start or restart the app normally
to load the changed code. The README documents how to rerun the isolated suite.
