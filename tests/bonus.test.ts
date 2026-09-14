import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture";
import { HABITS } from "../src/config/habits";
import { addDays } from "../src/lib/dates";
import { getHabitRuntimeState } from "../src/lib/habit-state";
import {
  emptyDay,
  getBonusActivitySummary,
  getHabitMatrixState,
  habitValue,
  scoreDay,
  weeklyScore,
} from "../src/lib/scoring";
import { aggregate, streak } from "../src/lib/analytics";
import type { AppState, HabitId, Session } from "../src/lib/types";

const habit = (id: HabitId) => HABITS.find((h) => h.id === id)!;
const dateFor = (day: number) => addDays("2026-09-13", day - 1);
function session(
  state: AppState,
  day: number,
  type: Session["type"],
  minutes = 45,
) {
  state.sessions.push({
    id: `${state.sessions.length}`,
    date: dateFor(day),
    type,
    minutes,
    name: "Running",
    module: "",
    task: "",
    notes: "",
  });
}
function protectedDay(state: AppState, day: number) {
  const date = dateFor(day);
  state.logs.push({
    date,
    rules: {},
    data: {
      ...emptyDay(),
      prayers: Array(5).fill(true),
      istighfar: 1000,
      selfControl: true,
      bedtime: "00:00",
      wakeTime: "07:00",
    },
  });
  state.videos[0].completedDate = date;
  state.videos[1].completedDate = date;
}

test("A-B: early Quran is optional, persists in totals, and does not enter official streaks or scores", () => {
  const s = fixture(),
    date = dateFor(5),
    quran = habit("quran");
  const runtime = getHabitRuntimeState(quran, date, s);
  assert.equal(runtime.state, "bonus");
  assert.equal(runtime.canLog, true);
  assert.equal(runtime.affectsMinimumScore, false);
  assert.equal(runtime.affectsTargetScore, false);
  assert.equal(runtime.officialStreakActive, false);
  assert.equal(getHabitMatrixState(s, date, quran, dateFor(60)), "bonus_empty");
  const before = scoreDay(s, date);
  s.logs.push({ date, rules: {}, data: { ...emptyDay(), quran: 5 } });
  assert.deepEqual(scoreDay(s, date), before);
  assert.equal(aggregate(s, dateFor(1), dateFor(20)).quran, 5);
  assert.deepEqual(streak(s, "quran", dateFor(14)), { current: 0, longest: 0 });
  assert.equal(getBonusActivitySummary(s, date).activities, 1);
  assert.equal(getBonusActivitySummary(s, date).minutes, 0);
  assert.equal(
    getHabitMatrixState(s, date, quran, dateFor(60)),
    "bonus_completed",
  );
});

test("C: Day 15 activates eight daily requirements, including morning routine", () => {
  const s = fixture(),
    date = dateFor(15);
  assert.equal(scoreDay(s, dateFor(14)).total, 5);
  assert.equal(scoreDay(s, date).total, 8);
  for (const id of ["quran", "wake", "product"] as const) {
    assert.equal(
      getHabitRuntimeState(habit(id), date, s).state,
      "active_required",
    );
    assert.equal(
      getHabitMatrixState(s, date, habit(id), dateFor(16)),
      "required_missed",
    );
    assert.equal(getHabitMatrixState(s, date, habit(id), date), "pending");
  }
  s.logs.push({ date, rules: {}, data: { ...emptyDay(), quran: 1 } });
  assert.equal(scoreDay(s, date).minimum, 1);
  assert.equal(
    getHabitMatrixState(s, date, habit("quran"), dateFor(16)),
    "minimum",
  );
  s.logs[0].data.quran = 2;
  assert.equal(
    getHabitMatrixState(s, date, habit("quran"), dateFor(16)),
    "target",
  );
  s.logs[0].data.quran = 3;
  assert.equal(
    getHabitMatrixState(s, date, habit("quran"), dateFor(16)),
    "exceeded",
  );
});

for (const type of ["sport", "coursera"] as const)
  test(`D-F: ${type} early sessions never fulfill an official activation-week quota`, () => {
    for (const weekStart of [0, 1] as const) {
      const s = fixture();
      s.settings.weekStart = weekStart;
      assert.equal(weeklyScore(s, dateFor(20), type).active, false);
      session(s, 20, type);
      session(s, 35, type);
      session(s, 36, type);
      assert.equal(
        weeklyScore(s, dateFor(20), type, dateFor(60)).active,
        false,
      );
      assert.equal(weeklyScore(s, dateFor(35), type, dateFor(60)).value, 0);
      assert.equal(weeklyScore(s, dateFor(36), type).value, 1);
      assert.equal(habitValue(s, dateFor(36), type), 1);
      assert.equal(weeklyScore(s, dateFor(36), type).minimum, 2);
      assert.equal(weeklyScore(s, dateFor(36), type).target, 3);
      assert.equal(
        getBonusActivitySummary(s, dateFor(1), dateFor(60)).activities,
        2,
      );
      assert.equal(
        getHabitMatrixState(s, dateFor(20), habit(type), dateFor(60)),
        "bonus_completed",
      );
      assert.equal(
        getHabitMatrixState(s, dateFor(21), habit(type), dateFor(60)),
        "bonus_empty",
      );
      assert.equal(aggregate(s, dateFor(1), dateFor(60))[type], 3);
    }
  });

test("G-H: optional productivity never reduces minimum or target scores after activation", () => {
  const s = fixture(),
    date = dateFor(50),
    before = scoreDay(s, date);
  for (const type of ["web", "accounting"] as const) {
    assert.equal(
      getHabitRuntimeState(habit(type), date, s).state,
      "active_optional",
    );
    assert.equal(
      getHabitMatrixState(s, date, habit(type), dateFor(60)),
      "optional_empty",
    );
    session(s, 50, type, 30);
    assert.equal(
      getHabitMatrixState(s, date, habit(type), dateFor(60)),
      "optional_completed",
    );
    assert.deepEqual(streak(s, type, dateFor(60)), { current: 0, longest: 0 });
  }
  assert.deepEqual(scoreDay(s, date), before);
  assert.equal(getBonusActivitySummary(s, date).activities, 2);
});

test("I-J: bonus effort cannot rescue missing EPS or inflate core above 100%", () => {
  const s = fixture(),
    date = dateFor(8);
  protectedDay(s, 8);
  // Sleep logging alone must not manufacture extra effort.
  assert.equal(getBonusActivitySummary(s, date).activities, 0);
  assert.equal(scoreDay(s, date).minimumPct, 100);
  s.logs[0].data.quran = 4;
  s.logs[0].data.product = 120;
  session(s, 8, "sport");
  const bonus = getBonusActivitySummary(s, date);
  assert.equal(bonus.activities, 3);
  assert.equal(bonus.minutes, 165);
  assert.equal(scoreDay(s, date).targetPct, 100);
  assert.equal(scoreDay(s, date).status, "Exceptional day");
  s.videos.forEach((v) => (v.completedDate = null));
  session(s, 8, "coursera");
  session(s, 8, "web");
  assert.equal(scoreDay(s, date).minimumPct, 80);
  assert.equal(scoreDay(s, date).targetPct, 80);
  assert.equal(scoreDay(s, date).status, "In progress");
});

test("historical early entries stay bonus after later phases and EPS completion", () => {
  const s = fixture();
  for (const day of [3, 4, 8, 11, 12, 14, 15, 16])
    s.logs.push({
      date: dateFor(day),
      rules: {},
      data: { ...emptyDay(), quran: 5 },
    });
  const before = scoreDay(s, dateFor(5));
  s.videos.forEach(
    (v, i) => (v.completedDate = dateFor(20 + Math.floor(i / 2))),
  );
  assert.deepEqual(scoreDay(s, dateFor(5)), before);
  assert.equal(
    getHabitRuntimeState(habit("eps"), dateFor(55), s).state,
    "completed",
  );
  assert.equal(
    getHabitMatrixState(s, dateFor(55), habit("eps"), dateFor(60)),
    "completed_program",
  );
  assert.equal(
    getBonusActivitySummary(s, dateFor(1), dateFor(60)).byHabit[0].earlyDays,
    6,
  );
  assert.deepEqual(streak(s, "quran", dateFor(17)), { current: 2, longest: 2 });
  assert.equal(aggregate(s, dateFor(1), dateFor(60)).quran, 40);
});

test("configuration can disable early access or explicitly require optional productivity", () => {
  const s = fixture();
  assert.equal(
    getHabitRuntimeState(
      { ...habit("quran"), allowEarlyAccess: false },
      dateFor(5),
      s,
    ).canLog,
    false,
  );
  assert.equal(
    getHabitRuntimeState({ ...habit("quran"), enabled: false }, dateFor(20), s)
      .state,
    "inactive",
  );
  assert.equal(
    getHabitRuntimeState(
      { ...habit("web"), requiredAfterActivation: true, frequency: "daily" },
      dateFor(50),
      s,
    ).affectsMinimumScore,
    true,
  );
  for (const day of [0, 61])
    assert.equal(
      getHabitRuntimeState(habit("quran"), dateFor(day), s).canLog,
      false,
    );
});

test("sleep logging does not count as extra effort; explicitly logging an early morning does", () => {
  const s = fixture(),
    date = dateFor(5);
  protectedDay(s, 5);
  assert.equal(getBonusActivitySummary(s, date).activities, 0);
  assert.equal(scoreDay(s, date).status, "Target day");
  s.logs[0].data.morningRoutineLogged = true;
  assert.equal(getBonusActivitySummary(s, date).activities, 1);
  assert.equal(getBonusActivitySummary(s, date).minutes, 0);
  s.logs[0].data.wakeTime = "";
  assert.equal(getBonusActivitySummary(s, date).activities, 0);
});
