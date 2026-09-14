import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { today, addDays } from "../src/lib/dates";
import { scoreDay } from "../src/lib/scoring";
import type { AppState } from "../src/lib/types";
import pg from "pg";
// This fixed schema belongs only to integration tests. Never clear sixty.
const testPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await testPool.query(
  "TRUNCATE sixty_integration.daily_logs, sixty_integration.sessions, sixty_integration.weekly_reviews",
);
await testPool.query(
  "UPDATE sixty_integration.eps_videos SET completed_date=NULL,notes=''",
);
await testPool.query(
  "UPDATE sixty_integration.product_milestones SET completed=false",
);
await testPool.query(
  "UPDATE sixty_integration.challenges SET settings=jsonb_set(settings,'{targets}','{}'::jsonb)",
);
await testPool.end();
const base = "http://127.0.0.1:3001";
const login = await fetch(base + "/api/auth", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password: process.env.APP_PASSWORD }),
});
assert.equal(login.status, 200);
const cookie = login.headers.get("set-cookie")!.split(";")[0];
const headers = { "Content-Type": "application/json", Cookie: cookie };
const state = async (): Promise<AppState> => {
  const r = await fetch(base + "/api/state", { headers });
  assert.equal(r.status, 200);
  return r.json();
};
const initial = await state();
assert.equal(
  initial.settings.startDate,
  "2026-08-03",
  "Refusing writes: expected isolated integration fixture.",
);
const send = async (action: unknown, status = 200) => {
  const r = await fetch(base + "/api/track", {
    method: "POST",
    headers,
    body: JSON.stringify(action),
  });
  const body = await r.json();
  assert.equal(r.status, status, JSON.stringify(body));
  return body;
};
const date = today();
await send({
  type: "day",
  date,
  patch: {
    prayers: [true, true, true, true, true],
    istighfar: 1000,
    selfControl: true,
    bedtime: "00:00",
    wakeTime: "08:00",
    quran: 2,
    product: 120,
    note: "Integration check",
  },
});
await send({ type: "day", date, patch: { istighfar: 1500 } });
let saved = await state();
assert.equal(saved.logs.find((l) => l.date === date)?.data.istighfar, 1500);
assert.deepEqual(saved.logs.find((l) => l.date === date)?.data.prayers, [
  true,
  true,
  true,
  true,
  true,
]);
console.log(
  "PASS daily create, partial update, sleep, prayers, and reload persistence",
);
const responses = await Promise.all(
  [1, 2, 3].map((id) =>
    fetch(base + "/api/track", {
      method: "POST",
      headers,
      body: JSON.stringify({ type: "video", id, completedDate: date }),
    }),
  ),
);
assert.deepEqual(responses.map((r) => r.status).sort(), [200, 200, 400]);
saved = await state();
assert.equal(saved.videos.filter((v) => v.completedDate === date).length, 2);
assert.equal(scoreDay(saved, date).minimumPct, 100);
console.log("PASS concurrent EPS writes enforce two/day and daily completion");
const first = saved.videos.find((v) => v.completedDate === date)!;
await send({
  type: "video",
  id: first.id,
  completedDate: date,
  title: "Edited lesson",
  notes: "Persisted notes",
});
saved = await state();
assert.equal(
  saved.videos.find((v) => v.id === first.id)?.notes,
  "Persisted notes",
);
await send({
  type: "settings",
  settings: {
    ...saved.settings,
    targets: { quran: { minimum: 2, target: 4, maximum: null } },
  },
});
saved = await state();
assert.equal(saved.logs.find((l) => l.date === date)?.rules.quran?.target, 2);
await send(
  {
    type: "settings",
    settings: { ...saved.settings, startDate: "2026-08-04" },
  },
  400,
);
console.log(
  "PASS lesson edits, historical rule snapshots, and start-date protection",
);
for (const type of ["sport", "coursera", "web", "accounting"] as const) {
  const session = {
    id: randomUUID(),
    type,
    date,
    name: type === "sport" ? "Running" : "Integration project",
    module: "Module 1",
    task: "Finished task",
    minutes: 60,
    notes: "Activity note",
  };
  await send({ type: "session", session });
  await send({ type: "session", session: { ...session, minutes: 90 } });
  saved = await state();
  assert.equal(saved.sessions.find((s) => s.id === session.id)?.minutes, 90);
  await send({ type: "deleteSession", id: session.id });
  assert.ok(!(await state()).sessions.some((s) => s.id === session.id));
}
console.log("PASS create, edit, and delete for all four activity types");
await send({ type: "milestone", id: 1, completed: true });
assert.ok((await state()).milestones.find((m) => m.id === 1)?.completed);
await send({ type: "milestone", id: 1, completed: false });
await send({
  type: "review",
  week: 1,
  good: "Showed up",
  difficult: "Focus",
  improve: "One thing",
});
assert.equal(
  (await state()).reviews.find((r) => r.week === 1)?.good,
  "Showed up",
);
await send({ type: "day", date: addDays(date, 1), patch: { quran: 2 } }, 400);
await send({ type: "day", date: "2026-08-03", patch: { quran: 2 } });
const early = await state();
assert.equal(early.logs.find((l) => l.date === "2026-08-03")?.data.quran, 2);
assert.equal(scoreDay(early, "2026-08-03").total, 5);
assert.equal(scoreDay(early, "2026-08-03").minimumPct, 0);
await send({ type: "deleteDay", date: "2026-08-03" });
await send({ type: "day", date, patch: { istighfar: -1 } }, 400);
await send({ type: "deleteDay", date });
saved = await state();
assert.ok(!saved.logs.some((l) => l.date === date));
assert.equal(saved.videos.filter((v) => v.completedDate === date).length, 0);
console.log(
  "PASS milestones, reflections, validation, phase guards, and complete day deletion",
);
console.log(
  "All isolated Neon integration checks passed. Personal challenge untouched.",
);
