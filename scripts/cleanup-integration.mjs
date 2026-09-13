import pg from "pg";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const { rows } = await pool.query(
    "SELECT (SELECT count(*)::int FROM sixty.daily_logs) AS logs,(SELECT count(*)::int FROM sixty.eps_videos WHERE completed_date IS NOT NULL) AS completed_videos,(SELECT count(*)::int FROM sixty.sessions) AS sessions,(SELECT count(*)::int FROM sixty.weekly_reviews) AS reviews,(SELECT count(*)::int FROM sixty.product_milestones WHERE completed) AS milestones",
  );
  console.log("Personal challenge progress:", rows[0]);
  // The schema below was created exclusively by this project's integration fixtures.
  await pool.query("DROP SCHEMA IF EXISTS sixty_integration CASCADE");
  console.log(
    "Removed isolated integration schema. Personal schema preserved.",
  );
} finally {
  await pool.end();
}
