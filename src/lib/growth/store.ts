import "server-only";
import type { PoolClient } from "pg";
import { db, DB_SCHEMA as S } from "../db";
import { dateInTimeZone } from "../dates";
import { emptyGrowth, OWNER_ID } from "./types";
import type { Activity, ActivityRule, GrowthState } from "./types";
import {
  getEffectiveRule,
  getActivityRuntimeState,
  entryValue,
} from "./runtime";
import type { GrowthAction } from "./validation";
const tables = {
  activities: "activities",
  rules: "activity_rule_versions",
  programs: "programs",
  phases: "program_phases",
  categories: "life_areas",
  goals: "goals",
  projects: "projects",
  projectItems: "project_items",
  templates: "activity_templates",
} as const;
export class InputError extends Error {}
export async function ownerTransaction<T>(fn: (c: PoolClient) => Promise<T>) {
  const c = await db().connect();
  try {
    await c.query("BEGIN");
    await c.query("SET LOCAL ROLE sixty_restored_runtime");
    await c.query("SELECT set_config('app.owner_id',$1,true)", [OWNER_ID]);
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export async function loadGrowth(
  c: PoolClient,
  from: string,
  to: string,
): Promise<GrowthState> {
  const s = emptyGrowth();
  s.from = from;
  s.to = to;
  const definitions = (
    await c.query(
      Object.entries(tables)
        .map(
          ([key, table]) =>
            `SELECT '${key}' AS kind,data,created_at,id FROM ${S}.${table} WHERE owner_id=$1`,
        )
        .join(" UNION ALL ") + " ORDER BY created_at,id",
      [OWNER_ID],
    )
  ).rows;
  for (const key of Object.keys(tables))
    Object.assign(s, {
      [key]: definitions.filter((r) => r.kind === key).map((r) => r.data),
    });
  s.entries = (
    await c.query(
      `SELECT id,activity_id AS "activityId",date::text,rule_id AS "ruleId",rule_snapshot AS rule,numeric_value::float8 AS value,duration_minutes::float8 AS minutes,time_value AS time,checked_items AS checked,notes,subtype,created_at AS "createdAt" FROM ${S}.activity_entries WHERE owner_id=$1 AND date BETWEEN $2 AND $3 ORDER BY date,id`,
      [OWNER_ID, from, to],
    )
  ).rows;
  for (const [key, table, clause] of [
    ["goalProgress", "goal_progress_entries", "date BETWEEN $2 AND $3"],
    ["workSessions", "project_work_sessions", "date BETWEEN $2 AND $3"],
    ["reviews", "growth_reviews", "end_date >= $2 AND start_date <= $3"],
  ] as const) {
    const params = [OWNER_ID, from, to];
    const rows = (
      await c.query(
        `SELECT data FROM ${S}.${table} WHERE owner_id=$1 AND ${clause} ORDER BY created_at,id`,
        params,
      )
    ).rows;
    Object.assign(s, { [key]: rows.map((r) => r.data) });
  }
  const prefs = (
    await c.query(
      `SELECT data FROM ${S}.growth_preferences WHERE owner_id=$1`,
      [OWNER_ID],
    )
  ).rows[0];
  if (prefs) s.preferences = prefs.data;
  const totals = (
    await c.query(
      `SELECT activity_id,sum(numeric_value)::float8 AS total FROM ${S}.activity_entries WHERE owner_id=$1 AND date<$2 GROUP BY activity_id`,
      [OWNER_ID, from],
    )
  ).rows;
  s.totals = Object.fromEntries(totals.map((r) => [r.activity_id, r.total]));
  const goals = (
    await c.query(
      `SELECT g.id, CASE WHEN g.activity_id IS NULL THEN (SELECT COALESCE(sum(p.value),0) FROM ${S}.goal_progress_entries p WHERE p.owner_id=g.owner_id AND p.goal_id=g.id AND p.date BETWEEN (g.data->>'startDate')::date AND $2::date) ELSE (SELECT COALESCE(sum(e.numeric_value),0) FROM ${S}.activity_entries e WHERE e.owner_id=g.owner_id AND e.activity_id=g.activity_id AND e.date BETWEEN (g.data->>'startDate')::date AND $2::date) END::float8 AS total FROM ${S}.goals g WHERE g.owner_id=$1`,
      [OWNER_ID, to],
    )
  ).rows;
  s.goalTotals = Object.fromEntries(goals.map((g) => [g.id, g.total]));
  return s;
}
async function upsert<T extends { id: string }>(
  c: PoolClient,
  table: string,
  value: T,
  columns: string[] = [],
  values: unknown[] = [],
  immutable = false,
) {
  await c.query(
    `INSERT INTO ${S}.${table}(owner_id,id,data${columns.length ? "," + columns.join(",") : ""}) VALUES($1,$2,$3${values.map((_, i) => `,$${i + 4}`).join("")}) ON CONFLICT(owner_id,id) ${immutable ? "DO NOTHING" : `DO UPDATE SET data=EXCLUDED.data,updated_at=now()${columns.map((k) => `,${k}=EXCLUDED.${k}`).join("")}`}`,
    [OWNER_ID, value.id, JSON.stringify(value), ...values],
  );
}
async function requireRef(c: PoolClient, table: string, id: string | null) {
  if (
    id &&
    !(
      await c.query(`SELECT 1 FROM ${S}.${table} WHERE owner_id=$1 AND id=$2`, [
        OWNER_ID,
        id,
      ])
    ).rowCount
  )
    throw new InputError("The selected item is unavailable");
}
export async function mutateGrowth(c: PoolClient, action: GrowthAction) {
  await c.query(
    "SELECT id FROM " + S + ".growth_owners WHERE id=$1 FOR UPDATE",
    [OWNER_ID],
  );
  const pref = (
    await c.query(
      `SELECT data FROM ${S}.growth_preferences WHERE owner_id=$1`,
      [OWNER_ID],
    )
  ).rows[0]?.data;
  const now = dateInTimeZone(new Date(), pref?.timezone ?? "Africa/Casablanca");
  const actualDate = (date: string) => {
    if (date > now)
      throw new InputError(
        "Future dates are for planning. Log on or after that date.",
      );
  };
  const saveRule = async (r: ActivityRule) => {
    const activity = (
      await c.query(
        `SELECT data FROM ${S}.activities WHERE owner_id=$1 AND id=$2`,
        [OWNER_ID, r.activityId],
      )
    ).rows[0]?.data as Activity | undefined;
    if (!activity) throw new InputError("Activity unavailable");
    const prior = (
      await c.query(
        `SELECT data FROM ${S}.activity_rule_versions WHERE owner_id=$1 AND activity_id=$2`,
        [OWNER_ID, r.activityId],
      )
    ).rows.map((x) => x.data as ActivityRule);
    if (prior.some((p) => p.id === r.id))
      throw new InputError("Saved rules are immutable. Create a new version.");
    if (prior.length && r.validFrom <= now)
      throw new InputError(
        "Rule changes must start tomorrow or later to preserve history.",
      );
    if (!prior.length && r.validFrom < now && !activity.legacyId)
      throw new InputError("A new activity cannot introduce past obligations.");
    if (activity.legacyId && r.validFrom <= prior[0].endDate!)
      throw new InputError(
        "Original challenge rules are preserved. Schedule a standalone rule after the challenge.",
      );
    if (r.startDate < r.validFrom)
      throw new InputError("Activation cannot precede the effective date.");
    if (
      activity.type === "checklist" &&
      (r.target > activity.checklist.length ||
        r.minimum > activity.checklist.length)
    )
      throw new InputError("Checklist threshold exceeds item count.");
    if (activity.type === "time" && (!r.timeStart || !r.timeEnd))
      throw new InputError("Enter an acceptable time window.");
    await requireRef(c, "programs", r.programId);
    if (r.programId) {
      const p = (
        await c.query(
          `SELECT data FROM ${S}.programs WHERE owner_id=$1 AND id=$2`,
          [OWNER_ID, r.programId],
        )
      ).rows[0].data;
      if (
        r.startDate < p.startDate ||
        (p.endDate && (!r.endDate || r.endDate > p.endDate))
      )
        throw new InputError("Rule dates must fit inside the program.");
      await upsert(
        c,
        "program_activities",
        { id: r.id },
        ["activity_id", "program_id"],
        [r.activityId, r.programId],
        true,
      );
    }
    await upsert(
      c,
      "activity_rule_versions",
      r,
      ["activity_id", "program_id", "valid_from"],
      [r.activityId, r.programId, r.validFrom],
      true,
    );
  };
  switch (action.type) {
    case "activity": {
      const a = action.activity;
      const prior = (
        await c.query(
          `SELECT data FROM ${S}.activities WHERE owner_id=$1 AND id=$2`,
          [OWNER_ID, a.id],
        )
      ).rows[0]?.data as Activity | undefined;
      if (
        prior &&
        (a.type !== prior.type ||
          JSON.stringify(a.checklist) !== JSON.stringify(prior.checklist))
      )
        throw new InputError(
          "Duplicate this activity to change its tracking format or checklist while preserving history.",
        );
      if (!prior && a.legacyId)
        throw new InputError("Legacy identity is reserved");
      if (prior?.legacyId !== a.legacyId)
        throw new InputError("Activity identity cannot change");
      await requireRef(c, "life_areas", a.categoryId);
      const value = {
        ...a,
        createdOn: prior?.createdOn ?? now,
        archivedOn: a.archivedOn ? (prior?.archivedOn ?? now) : null,
        completedOn: a.completedOn ? (prior?.completedOn ?? now) : null,
        archivePeriods: prior?.archivePeriods ?? [],
      };
      if (a.archivedOn && !prior?.archivedOn)
        value.archivePeriods = [
          ...value.archivePeriods,
          { from: now, until: null },
        ];
      if (!a.archivedOn && prior?.archivedOn)
        value.archivePeriods = value.archivePeriods.map((p) =>
          p.until ? p : { ...p, until: now },
        );
      await upsert(c, "activities", value, ["legacy_id"], [a.legacyId ?? null]);
      if (action.rule) {
        if (action.rule.activityId !== a.id)
          throw new InputError("Rule/activity mismatch");
        await saveRule(action.rule);
      }
      break;
    }
    case "rule":
      await saveRule(action.rule);
      break;
    case "entry": {
      const e = action.entry;
      actualDate(e.date);
      const a = (
        await c.query(
          `SELECT data FROM ${S}.activities WHERE owner_id=$1 AND id=$2`,
          [OWNER_ID, e.activityId],
        )
      ).rows[0]?.data as Activity | undefined;
      if (!a) throw new InputError("Activity unavailable");
      const rules = (
        await c.query(
          `SELECT data FROM ${S}.activity_rule_versions WHERE owner_id=$1 AND activity_id=$2`,
          [OWNER_ID, a.id],
        )
      ).rows.map((x) => x.data as ActivityRule);
      const existing = (
        await c.query(
          `SELECT id,activity_id,date::text,rule_id,rule_snapshot FROM ${S}.activity_entries WHERE owner_id=$1 AND id=$2`,
          [OWNER_ID, e.id],
        )
      ).rows[0];
      if (
        existing &&
        (existing.activity_id !== e.activityId || existing.date !== e.date)
      )
        throw new InputError(
          "An entry cannot be moved; preserve its historical date.",
        );
      const r =
        existing?.rule_snapshot ?? getEffectiveRule(rules, a.id, e.date);
      if (!r) throw new InputError("No rule is available for that date");
      if (a.legacyId && r.programId === "00000000-0000-4000-8000-000000000060")
        throw new InputError(
          "Use the original challenge controls for this date.",
        );
      const p = r.programId
        ? (
            await c.query(
              `SELECT data FROM ${S}.programs WHERE owner_id=$1 AND id=$2`,
              [OWNER_ID, r.programId],
            )
          ).rows[0]?.data
        : undefined;
      const before = Number(
        (
          await c.query(
            `SELECT COALESCE(sum(numeric_value),0) AS total FROM ${S}.activity_entries WHERE owner_id=$1 AND activity_id=$2 AND date<$3`,
            [OWNER_ID, a.id, e.date],
          )
        ).rows[0].total,
      );
      if (!getActivityRuntimeState(a, r, e.date, before, p).canLog)
        throw new InputError("This activity is unavailable on that date.");
      if (e.checked.some((i) => !a.checklist.includes(i)))
        throw new InputError("Unknown checklist item");
      if (a.type === "time" && !e.time) throw new InputError("Enter a time");
      if (a.type === "boolean" && ![0, 1].includes(e.value))
        throw new InputError("Choose completed or not completed");
      const isSession = ["session", "frequency"].includes(a.type);
      const other = !isSession
        ? (
            await c.query(
              `SELECT id,rule_id,rule_snapshot FROM ${S}.activity_entries WHERE owner_id=$1 AND activity_id=$2 AND date=$3 LIMIT 1`,
              [OWNER_ID, a.id, e.date],
            )
          ).rows[0]
        : null;
      await c.query(
        `INSERT INTO ${S}.activity_entries(owner_id,id,activity_id,date,rule_id,rule_snapshot,numeric_value,duration_minutes,time_value,checked_items,notes,subtype) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(owner_id,id) DO UPDATE SET numeric_value=EXCLUDED.numeric_value,duration_minutes=EXCLUDED.duration_minutes,time_value=EXCLUDED.time_value,checked_items=EXCLUDED.checked_items,notes=EXCLUDED.notes,subtype=EXCLUDED.subtype,updated_at=now()`,
        [
          OWNER_ID,
          other?.id ?? e.id,
          a.id,
          e.date,
          other?.rule_id ?? r.id,
          JSON.stringify(other?.rule_snapshot ?? r),
          entryValue(a, { ...e, rule: r, ruleId: r.id }, r),
          e.minutes,
          e.time,
          JSON.stringify(e.checked),
          e.notes,
          e.subtype,
        ],
      );
      break;
    }
    case "program": {
      const p = action.value;
      const old = (
        await c.query(
          `SELECT data FROM ${S}.programs WHERE owner_id=$1 AND id=$2`,
          [OWNER_ID, p.id],
        )
      ).rows[0]?.data;
      if (old?.legacy)
        throw new InputError(
          "The original program is preserved. Create a new program.",
        );
      if (p.legacy) throw new InputError("Legacy identity is reserved");
      if (old && (old.startDate !== p.startDate || old.endDate !== p.endDate))
        throw new InputError(
          "Program dates are fixed after creation; use dated activity rules for future changes.",
        );
      await upsert(c, "programs", {
        ...p,
        completedOn: ["completed", "archived"].includes(p.status)
          ? (old?.completedOn ?? now)
          : null,
      });
      break;
    }
    case "phase": {
      const p = action.value;
      await requireRef(c, "programs", p.programId);
      const program = (
        await c.query(
          `SELECT data FROM ${S}.programs WHERE owner_id=$1 AND id=$2`,
          [OWNER_ID, p.programId],
        )
      ).rows[0].data;
      if (program.legacy) throw new InputError("Original phases are preserved");
      if (
        p.startDate < program.startDate ||
        (program.endDate && p.endDate > program.endDate)
      )
        throw new InputError("Phase must fit within program dates");
      const overlap = (
        await c.query(
          `SELECT 1 FROM ${S}.program_phases WHERE owner_id=$1 AND program_id=$2 AND id<>$3 AND data->>'startDate'<=$4 AND data->>'endDate'>=$5`,
          [OWNER_ID, p.programId, p.id, p.endDate, p.startDate],
        )
      ).rowCount;
      if (overlap) throw new InputError("Phases cannot overlap");
      await upsert(c, "program_phases", p, ["program_id"], [p.programId]);
      break;
    }
    case "category":
      await upsert(c, "life_areas", action.value);
      break;
    case "goal":
      await requireRef(c, "activities", action.value.activityId);
      await requireRef(c, "life_areas", action.value.categoryId);
      if (action.value.legacy) throw new InputError("Legacy identity reserved");
      await upsert(
        c,
        "goals",
        action.value,
        ["activity_id", "program_id"],
        [action.value.activityId, action.value.programId],
      );
      break;
    case "goalProgress":
      actualDate(action.value.date);
      await upsert(
        c,
        "goal_progress_entries",
        action.value,
        ["goal_id", "date", "value"],
        [action.value.goalId, action.value.date, action.value.value],
        true,
      );
      break;
    case "project":
      await requireRef(c, "life_areas", action.value.categoryId);
      if (action.value.legacy) throw new InputError("Legacy identity reserved");
      await upsert(
        c,
        "projects",
        action.value,
        ["program_id"],
        [action.value.programId],
      );
      break;
    case "item": {
      if (action.value.parentId) {
        const parent = (
          await c.query(
            `SELECT data FROM ${S}.project_items WHERE owner_id=$1 AND id=$2`,
            [OWNER_ID, action.value.parentId],
          )
        ).rows[0]?.data;
        if (
          !parent ||
          parent.projectId !== action.value.projectId ||
          parent.kind !== "milestone" ||
          action.value.kind !== "task"
        )
          throw new InputError("Choose a milestone in this project");
      }
      await upsert(
        c,
        "project_items",
        action.value,
        ["project_id"],
        [action.value.projectId],
      );
      break;
    }
    case "work":
      actualDate(action.value.date);
      await upsert(
        c,
        "project_work_sessions",
        action.value,
        ["project_id", "date", "minutes"],
        [action.value.projectId, action.value.date, action.value.minutes],
      );
      break;
    case "review":
      await upsert(
        c,
        "growth_reviews",
        action.value,
        ["start_date", "end_date", "program_id"],
        [action.value.startDate, action.value.endDate, action.value.programId],
      );
      break;
    case "template":
      await upsert(c, "activity_templates", action.value);
      break;
    case "preferences":
      await upsert(c, "growth_preferences", { id: OWNER_ID, ...action.value });
      break;
  }
}
