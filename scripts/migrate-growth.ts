import pg from "pg";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { legacyDefinitions } from "../src/lib/growth/legacy";
import { OWNER_ID } from "../src/lib/growth/types";
import type { AppState } from "../src/lib/types";
const schema = process.env.DATABASE_SCHEMA || "sixty";
if (!/^[a-z][a-z0-9_]*$/.test(schema)) throw Error("Invalid schema");
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const names = [
  "challenges",
  "phases",
  "habits",
  "daily_logs",
  "eps_videos",
  "sessions",
  "product_milestones",
  "weekly_reviews",
];
async function snapshot() {
  const result: Record<string, { count: number; sha256: string }> = {};
  for (const t of names) {
    const rows = (
      await c.query(
        `SELECT to_jsonb(t)::text AS row FROM ${schema}.${t} t ORDER BY to_jsonb(t)::text`,
      )
    ).rows;
    result[t] = {
      count: rows.length,
      sha256: createHash("sha256")
        .update(rows.map((r) => r.row).join("\n"))
        .digest("hex"),
    };
  }
  return result;
}
try {
  await c.query("BEGIN");
  await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
    schema + ":growth-migration",
  ]);
  await c.query(
    `LOCK TABLE ${names.map((t) => `${schema}.${t}`).join(",")} IN SHARE MODE`,
  );
  const before = await snapshot();
  await c.query("SELECT set_config('app.owner_id',$1,true)", [OWNER_ID]);
  await c.query(
    (await readFile("database/migrations/001_growth.sql", "utf8"))
      .replaceAll("sixty.", `${schema}.`)
      .replaceAll("ON SCHEMA sixty ", `ON SCHEMA ${schema} `)
      .replaceAll("schemaname='sixty'", `schemaname='${schema}'`),
  );
  const settings = (
    await c.query(`SELECT settings FROM ${schema}.challenges WHERE id=1`)
  ).rows[0]?.settings;
  if (!settings)
    throw Error(
      "Existing challenge missing; migration does not seed tracking data",
    );
  const definitions = legacyDefinitions({ settings } as AppState);
  const insert = async <T extends {id:string}>(
    table: string,
    value: T,
    extra: string[] = [],
    values: unknown[] = [],
  ) => {
    await c.query(
      `INSERT INTO ${schema}.${table}(owner_id,id,data${extra.length ? "," + extra.join(",") : ""}) VALUES($1,$2,$3${values.map((_, i) => `,$${i + 4}`).join("")}) ON CONFLICT DO NOTHING`,
      [OWNER_ID, value.id, JSON.stringify(value), ...values],
    );
  };
  await insert("programs", definitions.program);
  const categoryNames = [
    "Spiritual",
    "Health",
    "Fitness",
    "Learning",
    "Career",
    "Business",
    "Finance",
    "Personal",
  ];
  const categoryColors = [
    "#35d3a0",
    "#8c9cff",
    "#f2b76c",
    "#56c6e7",
    "#a28bfa",
    "#df91b6",
    "#e4c083",
    "#8c9aaa",
  ];
  for (const [index, name] of categoryNames.entries())
    await insert("life_areas", {
      id: `00000000-0000-4000-8000-${String(700 + index).padStart(12, "0")}`,
      name,
      icon: "◉",
      color: categoryColors[index],
      order: index,
      archived: false,
    });
  for (const a of definitions.activities)
    await insert("activities", a, ["legacy_id"], [a.legacyId]);
  for (const r of definitions.rules) {
    await insert(
      "activity_rule_versions",
      r,
      ["activity_id", "program_id", "valid_from"],
      [r.activityId, r.programId, r.validFrom],
    );
    await insert(
      "program_activities",
      { id: r.id },
      ["activity_id", "program_id"],
      [r.activityId, r.programId],
    );
  }
  for (const p of definitions.phases)
    await insert("program_phases", p, ["program_id"], [p.programId]);
  const after = await snapshot();
  if (JSON.stringify(before) !== JSON.stringify(after))
    throw Error("Preservation check failed; rolling back");
  const dates = (
    await c.query(`SELECT date::text FROM ${schema}.daily_logs ORDER BY date`)
  ).rows.map((r) => r.date);
  const rls = (
    await c.query(
      "SELECT tablename,rowsecurity FROM pg_tables WHERE schemaname=$1 AND tablename=ANY($2)",
      [
        schema,
        ["activities", "activity_entries", "programs", "goals", "projects"],
      ],
    )
  ).rows;
  await c.query("COMMIT");
  await mkdir("artifacts", { recursive: true });
  const report = {
    checkedAt: new Date().toISOString(),
    schema,
    before,
    after,
    unchanged: true,
    historicalDates: dates,
    rls,
  };
  try {
    await writeFile(
      `artifacts/growth-migration-initial-${schema}.json`,
      JSON.stringify(report, null, 2),
      { flag: "wx" },
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  await writeFile(
    `artifacts/growth-migration-${schema}.json`,
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify(
      { schema, before, after, unchanged: true, historicalDates: dates },
      null,
      2,
    ),
  );
} catch (e) {
  await c.query("ROLLBACK");
  throw e;
} finally {
  await c.end();
}
