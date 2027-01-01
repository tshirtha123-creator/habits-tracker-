import pg from "pg";
import { readFile, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const schema = process.env.DATABASE_SCHEMA || "sixty";
if (!/^[a-z][a-z0-9_]*$/.test(schema)) throw Error("Invalid schema");
const baseline = JSON.parse(
  await readFile(`artifacts/growth-migration-initial-${schema}.json`, "utf8"),
);
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
try {
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
  const after: Record<string, { count: number; sha256: string }> = {};
  for (const table of Object.keys(baseline.before)) {
    if (!/^[a-z_]+$/.test(table)) throw Error("Invalid table");
    const where = baseline.filters?.[table] ?? "";
    if (
      where &&
      !/^ WHERE [a-z_]+ (BETWEEN '[0-9-]+' AND '[0-9-]+'|IS NULL)$/.test(where)
    )
      throw Error("Invalid baseline filter");
    const rows = (
      await c.query(
        `SELECT to_jsonb(t)::text AS row FROM ${schema}.${table} t${where} ORDER BY to_jsonb(t)::text`,
      )
    ).rows;
    after[table] = {
      count: rows.length,
      sha256: createHash("sha256")
        .update(rows.map((r) => r.row).join("\n"))
        .digest("hex"),
    };
  }
  assert.deepEqual(
    after,
    baseline.before,
    "Original data must match pre-migration baseline",
  );
  await c.query("SET LOCAL ROLE sixty_restored_runtime");
  await c.query("SELECT set_config('app.owner_id',$1,true)", [
    "00000000-0000-4000-8000-000000000001",
  ]);
  const own = Number(
    (await c.query(`SELECT count(*) FROM ${schema}.activities`)).rows[0].count,
  );
  assert.ok(own >= 12);
  await c.query("SELECT set_config('app.owner_id',$1,true)", [randomUUID()]);
  const foreign = Number(
    (await c.query(`SELECT count(*) FROM ${schema}.activities`)).rows[0].count,
  );
  assert.equal(foreign, 0);
  await c.query("SAVEPOINT unauthorized_write");
  let denied = false;
  try {
    await c.query(
      `INSERT INTO ${schema}.activities(owner_id,id,data) VALUES($1,$2,'{}')`,
      ["00000000-0000-4000-8000-000000000001", randomUUID()],
    );
  } catch {
    denied = true;
  }
  await c.query("ROLLBACK TO SAVEPOINT unauthorized_write");
  assert.ok(denied);
  await c.query("SELECT set_config('app.owner_id',$1,true)", [
    "00000000-0000-4000-8000-000000000001",
  ]);
  await c.query("SAVEPOINT immutable_rule");
  let immutable = false;
  try {
    await c.query(
      `UPDATE ${schema}.activity_rule_versions SET data=data WHERE false`,
    );
  } catch {
    immutable = true;
  }
  await c.query("ROLLBACK TO SAVEPOINT immutable_rule");
  assert.ok(immutable);
  await c.query("ROLLBACK");
  const report = {
    checkedAt: new Date().toISOString(),
    schema,
    originalRowsUnchanged: true,
    after,
    security: {
      ownRows: own,
      foreignRows: foreign,
      foreignWriteDenied: denied,
      ruleUpdateDenied: immutable,
    },
  };
  await writeFile(
    `artifacts/growth-final-verification-${schema}.json`,
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await c.end();
}
