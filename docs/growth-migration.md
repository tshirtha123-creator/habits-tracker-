# Personal Growth OS migration

## Inspected system and safety plan

The existing app is Next.js App Router, React, pg, and Neon PostgreSQL, with a signed HTTP-only password session for one private owner. It does not use Supabase Auth or Supabase APIs. The `sixty` schema has no existing RLS policies. Keep this authentication boundary; do not invent Supabase credentials or migrate providers.

Read-only inspection on 2026-09-17 found: challenges 1, phases 3, habits 12, daily_logs 4 (2026-09-13 through 2026-09-16), eps_videos 70, sessions 0, product_milestones 8, weekly_reviews 0. All eight tables are preservation targets, including configuration and unfinished lessons/milestones.

Hard-coded logic lives in config/habits, config/challenge, habit-state, scoring, the legacy tracking API, and specialized controls. Retain these as the Program #1 compatibility implementation. New rules, schedules, values, and scoring are configuration-driven; names never dispatch behavior.

## Additive migration

`npm run db:growth` takes an advisory lock and table locks in one transaction, records counts and SHA-256 hashes of every original row (including IDs and timestamps), creates new owner-scoped tables and indexes, registers the current challenge and its activity definitions with stable IDs, then compares every original table before commit. Any mismatch rolls back. It never resets, deletes, or seeds over real data. Re-running preserves existing definitions through ON CONFLICT DO NOTHING. The verification report contains counts/hashes only, not personal notes or credentials.

Legacy values remain authoritative in their original tables. A read adapter exposes them as activity entries, including historical rule snapshots, individual sessions, and EPS completions. This avoids dual-writing or stale copied history. Existing controls still write their original tables; generic controls write activity_entries. The original challenge remains accessible at /challenge and its existing detail routes. New activity rules work independently after November 11.

New tables distinguish activities, rule versions, programs, phases, associations, entries, goals/progress, projects/items/work sessions, reviews, categories, templates, and preferences. Relations are owner-scoped. RLS is enabled and forced for new tables; server transactions set the authenticated private owner's identity. This preserves the single-owner product, not a claim of multi-user authentication.

## Historical rules

Rule versions are append-only. Future edits require an effective date later than today for an existing rule. Entry rows capture their rule ID and full rule snapshot. Dates without entries resolve the latest effective rule; ties use explicit priority and then stable ID. A single activity contributes at most once per date. Existing challenge snapshots are read unchanged. Weekly/monthly obligations close at the end of their eligible period and do not lower daily scores mid-period. Early and optional work stays separate.

## Validation

Run domain tests, isolated transaction integration tests, desktop/mobile browser checks, lint, typecheck, and production build. Never run legacy reset/cleanup scripts against the personal schema. Migration evidence is written to artifacts/growth-migration-verification.json. No new secrets or Supabase steps are required for this Neon installation.
