import { readFile } from "node:fs/promises";
import pg from "pg";
import {
  DEFAULT_SETTINGS,
  PHASES,
  PRODUCT_MILESTONES,
} from "../src/config/challenge";
import { HABITS } from "../src/config/habits";
if (!process.env.DATABASE_URL)
  throw new Error("Set DATABASE_URL in .env.local first.");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
const schema = process.env.DATABASE_SCHEMA || "sixty";
if (!/^[a-z][a-z0-9_]*$/.test(schema))
  throw new Error("Invalid database schema");
const seedSettings = {
  ...DEFAULT_SETTINGS,
  ...(schema !== "sixty" && process.env.TEST_START_DATE
    ? { startDate: process.env.TEST_START_DATE }
    : {}),
};
try {
  await client.query("BEGIN");
  await client.query(
    (await readFile(new URL("../database/schema.sql", import.meta.url), "utf8"))
      .replaceAll("sixty.", `${schema}.`)
      .replace(
        "CREATE SCHEMA IF NOT EXISTS sixty;",
        `CREATE SCHEMA IF NOT EXISTS ${schema};`,
      ),
  );
  await client.query(
    `INSERT INTO ${schema}.challenges(id,settings) VALUES(1,$1) ON CONFLICT DO NOTHING`,
    [JSON.stringify(seedSettings)],
  );
  for (const p of PHASES)
    await client.query(
      `INSERT INTO ${schema}.phases VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [p.id, p.name, p.start, p.end],
    );
  for (const h of HABITS)
    await client.query(
      `INSERT INTO ${schema}.habits VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET definition=EXCLUDED.definition`,
      [h.id, JSON.stringify(h)],
    );
  for (let i = 1; i <= 70; i++)
    await client.query(
      `INSERT INTO ${schema}.eps_videos(id,category,number,title) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
      [
        i,
        i <= 60 ? "EPS" : "Science Education",
        i <= 60 ? i : i - 60,
        i <= 60
          ? `EPS lesson ${String(i).padStart(2, "0")}`
          : `Science Education ${String(i - 60).padStart(2, "0")}`,
      ],
    );
  for (const [i, name] of PRODUCT_MILESTONES.entries())
    await client.query(
      `INSERT INTO ${schema}.product_milestones(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING`,
      [i + 1, name],
    );
  await client.query("COMMIT");
  console.log(
    "Neon schema and challenge configuration ready. Existing progress preserved.",
  );
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
