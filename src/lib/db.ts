import "server-only";
import { Pool, types } from "pg";
import type { AppState } from "./types";
types.setTypeParser(1082, (value) => value);
export const DB_SCHEMA = process.env.DATABASE_SCHEMA || "sixty";
if (!/^[a-z][a-z0-9_]*$/.test(DB_SCHEMA))
  throw new Error("Invalid database schema");
const globalDb = globalThis as unknown as { pool?: Pool };
export function db() {
  if (!process.env.DATABASE_URL)
    throw new Error(
      "DATABASE_URL is missing. Configure .env.local and run npm run db:setup.",
    );
  return (globalDb.pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
  }));
}
export async function loadState(): Promise<AppState> {
  const client = await db().connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const settings = await client.query(
      `SELECT settings FROM ${DB_SCHEMA}.challenges WHERE id=1`,
    );
    if (!settings.rows[0])
      throw new Error(
        "Database has not been initialized. Run npm run db:setup.",
      );
    const logs = await client.query(
      `SELECT date,data,rules FROM ${DB_SCHEMA}.daily_logs ORDER BY date`,
    );
    const videos = await client.query(
      `SELECT id,category,number,title,completed_date AS "completedDate",notes FROM ${DB_SCHEMA}.eps_videos ORDER BY id`,
    );
    const sessions = await client.query(
      `SELECT * FROM ${DB_SCHEMA}.sessions ORDER BY date DESC`,
    );
    const milestones = await client.query(
      `SELECT * FROM ${DB_SCHEMA}.product_milestones ORDER BY id`,
    );
    const reviews = await client.query(
      `SELECT week,good,difficult,improve FROM ${DB_SCHEMA}.weekly_reviews ORDER BY week`,
    );
    await client.query("COMMIT");
    return {
      settings: settings.rows[0].settings,
      logs: logs.rows,
      videos: videos.rows,
      sessions: sessions.rows,
      milestones: milestones.rows,
      reviews: reviews.rows,
    };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
