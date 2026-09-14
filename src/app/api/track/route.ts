import { NextResponse } from "next/server";
import { z } from "zod";
import { authorized, validOrigin } from "@/lib/auth";
import { db, DB_SCHEMA } from "@/lib/db";
import {
  dateSchema,
  dayPatch,
  settingsSchema,
  sessionSchema,
} from "@/lib/validation";
import { HABITS } from "@/config/habits";
import { challengeDay, today } from "@/lib/dates";
import { emptyDay } from "@/lib/scoring";
import { getHabitRuntimeState } from "@/lib/habit-state";
import type { HabitId, Settings } from "@/lib/types";
const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("day"), date: dateSchema, patch: dayPatch }),
  z.object({ type: z.literal("deleteDay"), date: dateSchema }),
  z.object({
    type: z.literal("video"),
    id: z.number().int().min(1).max(70),
    completedDate: dateSchema.nullable(),
    title: z.string().max(300).optional(),
    notes: z.string().max(10000).optional(),
  }),
  z.object({ type: z.literal("session"), session: sessionSchema }),
  z.object({ type: z.literal("deleteSession"), id: z.uuid() }),
  z.object({
    type: z.literal("milestone"),
    id: z.number().int().min(1).max(8),
    completed: z.boolean(),
  }),
  z.object({
    type: z.literal("review"),
    week: z.number().int().min(1).max(10),
    good: z.string().max(10000),
    difficult: z.string().max(10000),
    improve: z.string().max(10000),
  }),
  z.object({ type: z.literal("settings"), settings: settingsSchema }),
]);
export async function POST(request: Request) {
  if (!(await authorized()))
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 },
    );
  if (!(await validOrigin(request)))
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  let action: z.infer<typeof actionSchema>;
  try {
    action = actionSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Please check the entered values." },
      { status: 400 },
    );
  }
  let client;
  try {
    client = await db().connect();
  } catch {
    return NextResponse.json(
      {
        error:
          "Database unavailable. Your change has not been saved. Please retry.",
      },
      { status: 503 },
    );
  }
  try {
    await client.query("BEGIN");
    const row = await client.query(
      `SELECT settings FROM ${DB_SCHEMA}.challenges WHERE id=1 FOR UPDATE`,
    );
    const settings = row.rows[0].settings as Settings;
    const validateDate = (date: string) => {
      const day = challengeDay(date, settings.startDate);
      if (day < 1 || day > 60)
        throw new Error("This activity is not active on the selected date.");
      if (date > today())
        throw new Error(
          "Future days are available to preview. Log progress on or after that date.",
        );
    };
    const validateHabit = (date: string, id: HabitId) => {
      validateDate(date);
      const habit = HABITS.find((h) => h.id === id)!;
      if (!getHabitRuntimeState(habit, date, { settings }).canLog)
        throw new Error("This activity is not active on the selected date.");
    };
    const snapshot = Object.fromEntries(
      HABITS.map((h) => [
        h.id,
        settings.targets[h.id] ?? {
          minimum: h.minimum,
          target: h.target,
          maximum: h.maximum,
        },
      ]),
    );
    const ensureLog = async (date: string) =>
      client.query(
        `INSERT INTO ${DB_SCHEMA}.daily_logs(date,data,rules) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`,
        [date, JSON.stringify(emptyDay()), JSON.stringify(snapshot)],
      );
    switch (action.type) {
      case "day": {
        validateDate(action.date);
        const fields: Partial<Record<keyof typeof action.patch, HabitId>> = {
          prayers: "prayer",
          istighfar: "istighfar",
          selfControl: "selfControl",
          bedtime: "sleep",
          wakeTime: "sleep",
          morningRoutineLogged: "wake",
          quran: "quran",
          product: "product",
        };
        for (const key of Object.keys(
          action.patch,
        ) as (keyof typeof action.patch)[]) {
          const id = fields[key];
          if (id) validateHabit(action.date, id);
        }
        await ensureLog(action.date);
        await client.query(
          `UPDATE ${DB_SCHEMA}.daily_logs SET data=data || $2::jsonb,updated_at=now() WHERE date=$1`,
          [action.date, JSON.stringify(action.patch)],
        );
        break;
      }
      case "deleteDay": {
        validateDate(action.date);
        await client.query(
          `DELETE FROM ${DB_SCHEMA}.daily_logs WHERE date=$1`,
          [action.date],
        );
        await client.query(
          `UPDATE ${DB_SCHEMA}.eps_videos SET completed_date=NULL WHERE completed_date=$1`,
          [action.date],
        );
        await client.query(`DELETE FROM ${DB_SCHEMA}.sessions WHERE date=$1`, [
          action.date,
        ]);
        break;
      }
      case "video": {
        if (action.completedDate) {
          validateDate(action.completedDate);
          const count = await client.query(
            `SELECT count(*)::int AS count FROM ${DB_SCHEMA}.eps_videos WHERE completed_date=$1 AND id<>$2`,
            [action.completedDate, action.id],
          );
          if (count.rows[0].count >= 2)
            throw new Error(
              "Your EPS limit is two videos per day. Keep tomorrow manageable.",
            );
          await ensureLog(action.completedDate);
        }
        await client.query(
          `UPDATE ${DB_SCHEMA}.eps_videos SET completed_date=$2,title=COALESCE($3,title),notes=COALESCE($4,notes) WHERE id=$1`,
          [
            action.id,
            action.completedDate,
            action.title ?? null,
            action.notes ?? null,
          ],
        );
        break;
      }
      case "session": {
        const s = action.session;
        validateHabit(s.date, s.type);
        await ensureLog(s.date);
        await client.query(
          `INSERT INTO ${DB_SCHEMA}.sessions(id,date,type,name,module,task,minutes,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO UPDATE SET date=EXCLUDED.date,type=EXCLUDED.type,name=EXCLUDED.name,module=EXCLUDED.module,task=EXCLUDED.task,minutes=EXCLUDED.minutes,notes=EXCLUDED.notes`,
          [s.id, s.date, s.type, s.name, s.module, s.task, s.minutes, s.notes],
        );
        break;
      }
      case "deleteSession":
        await client.query(`DELETE FROM ${DB_SCHEMA}.sessions WHERE id=$1`, [
          action.id,
        ]);
        break;
      case "milestone": {
        validateHabit(today(), "product");
        await client.query(
          `UPDATE ${DB_SCHEMA}.product_milestones SET completed=$2 WHERE id=$1`,
          [action.id, action.completed],
        );
        break;
      }
      case "review":
        await client.query(
          `INSERT INTO ${DB_SCHEMA}.weekly_reviews(week,good,difficult,improve) VALUES($1,$2,$3,$4) ON CONFLICT(week) DO UPDATE SET good=EXCLUDED.good,difficult=EXCLUDED.difficult,improve=EXCLUDED.improve,updated_at=now()`,
          [action.week, action.good, action.difficult, action.improve],
        );
        break;
      case "settings": {
        if (action.settings.startDate !== settings.startDate) {
          const count = await client.query(
            `SELECT (SELECT count(*) FROM ${DB_SCHEMA}.daily_logs)+(SELECT count(*) FROM ${DB_SCHEMA}.sessions)+(SELECT count(*) FROM ${DB_SCHEMA}.eps_videos WHERE completed_date IS NOT NULL)+(SELECT count(*) FROM ${DB_SCHEMA}.weekly_reviews)+(SELECT count(*) FROM ${DB_SCHEMA}.product_milestones WHERE completed) AS count`,
          );
          if (Number(count.rows[0].count) > 0)
            throw new Error(
              "The start date is locked once progress is recorded to preserve your history.",
            );
        }
        await client.query(
          `UPDATE ${DB_SCHEMA}.challenges SET settings=$1,updated_at=now() WHERE id=1`,
          [JSON.stringify(action.settings)],
        );
        break;
      }
    }
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    const message = error instanceof Error ? error.message : "Unable to save";
    const expected =
      /active on|Future days|EPS limit|start date is locked/.test(message);
    if (!expected) console.error("Save failed:", message);
    return NextResponse.json(
      {
        error: expected
          ? message
          : "Your change could not be saved. Please retry.",
      },
      { status: expected ? 400 : 503 },
    );
  } finally {
    client.release();
  }
}
