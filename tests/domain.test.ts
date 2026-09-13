import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, PRODUCT_MILESTONES } from "../src/config/challenge";
import { HABITS } from "../src/config/habits";
import {
  addDays,
  challengeDay,
  challengeStatus,
  dateInTimeZone,
  phaseForDay,
  sleepHours,
  weekBounds,
} from "../src/lib/dates";
import {
  activeHabits,
  achievement,
  dayData,
  emptyDay,
  habitValue,
  ruleFor,
  scoreDay,
  weeklyScore,
} from "../src/lib/scoring";
import { aggregate, epsStats, streak } from "../src/lib/analytics";
import { dayPatch, settingsSchema } from "../src/lib/validation";
import type { AppState } from "../src/lib/types";
export function fixture(): AppState {
  return {
    settings: structuredClone(DEFAULT_SETTINGS),
    logs: [],
    sessions: [],
    reviews: [],
    milestones: PRODUCT_MILESTONES.map((name, i) => ({
      id: i + 1,
      name,
      completed: false,
    })),
    videos: Array.from({ length: 70 }, (_, i) => ({
      id: i + 1,
      number: i < 60 ? i + 1 : i - 59,
      category: i < 60 ? "EPS" : "Science Education",
      title: `Lesson ${i + 1}`,
      completedDate: null,
      notes: "",
    })),
  };
}
test("default and partial customized settings validate", () => {
  assert.equal(settingsSchema.safeParse(DEFAULT_SETTINGS).success, true);
  assert.equal(
    settingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      targets: { quran: { minimum: 1, target: 3, maximum: null } },
    }).success,
    true,
  );
});
test("finishing the last EPS lesson satisfies the final day target", () => {
  const s = fixture();
  for (let i = 0; i < 69; i++)
    s.videos[i].completedDate = addDays(
      s.settings.startDate,
      Math.floor(i / 2),
    );
  s.videos[69].completedDate = "2026-10-18";
  assert.equal(
    ruleFor(
      s,
      "2026-10-18",
      HABITS.find((h) => h.id === "eps")!,
    ).target,
    1,
  );
  assert.equal(
    achievement(
      habitValue(s, "2026-10-18", "eps"),
      ruleFor(
        s,
        "2026-10-18",
        HABITS.find((h) => h.id === "eps")!,
      ),
      "eps",
    ),
    "target",
  );
});
const boundaries = [
  ["2026-09-12", 0, null, "upcoming"],
  ["2026-09-13", 1, 1, "active"],
  ["2026-09-26", 14, 1, "active"],
  ["2026-09-27", 15, 2, "active"],
  ["2026-10-17", 35, 2, "active"],
  ["2026-10-18", 36, 3, "active"],
  ["2026-11-11", 60, 3, "active"],
  ["2026-11-12", 61, null, "completed"],
] as const;
for (const [date, day, phase, status] of boundaries)
  test(`date boundary ${date}`, () => {
    assert.equal(challengeDay(date, "2026-09-13"), day);
    assert.equal(phaseForDay(day)?.id ?? null, phase);
    assert.equal(challengeStatus(date, "2026-09-13").status, status);
  });
test("all 60 dates remain consecutive across daylight saving transition", () => {
  for (let i = 0; i < 60; i++)
    assert.equal(challengeDay(addDays("2026-09-13", i), "2026-09-13"), i + 1);
  assert.equal(addDays("2026-09-13", 59), "2026-11-11");
});
test("challenge day opens at Qyzylorda midnight", () => {
  const instant = new Date("2026-09-12T19:00:00Z");
  assert.equal(dateInTimeZone(instant, "Asia/Qyzylorda"), "2026-09-13");
  assert.equal(dateInTimeZone(instant, "Europe/Paris"), "2026-09-12");
});
test("inactive, weekly, flexible, and bonus habits never reduce daily minimum score", () => {
  const s = fixture();
  assert.equal(scoreDay(s, "2026-09-12").total, 0);
  assert.equal(scoreDay(s, "2026-09-13").total, 5);
  assert.equal(scoreDay(s, "2026-09-27").total, 7);
  assert.equal(scoreDay(s, "2026-10-18").total, 7);
  assert.ok(!activeHabits(s, "2026-09-13").some((h) => h.id === "quran"));
  assert.ok(activeHabits(s, "2026-10-18").some((h) => h.id === "accounting"));
});
test("Phase 2 minimum day is protected without reaching every target", () => {
  const s = fixture(),
    date = "2026-09-27";
  s.logs.push({
    date,
    rules: {},
    data: {
      ...emptyDay(),
      prayers: [true, true, true, true, true],
      istighfar: 1000,
      selfControl: true,
      bedtime: "23:30",
      wakeTime: "06:30",
      quran: 1,
      product: 60,
    },
  });
  s.videos[0].completedDate = date;
  const result = scoreDay(s, date);
  assert.equal(result.minimumPct, 100);
  assert.equal(result.target, 4);
  assert.equal(result.status, "Good day");
  assert.equal(habitValue(s, date, "wake"), 0);
});
test("exceptional work never escalates future goals", () => {
  const s = fixture(),
    date = "2026-09-27";
  s.logs.push({
    date,
    rules: {},
    data: {
      ...emptyDay(),
      prayers: [true, true, true, true, true],
      istighfar: 3000,
      selfControl: true,
      bedtime: "00:00",
      wakeTime: "08:00",
      quran: 10,
      product: 180,
    },
  });
  s.videos[0].completedDate = date;
  s.videos[1].completedDate = date;
  assert.equal(scoreDay(s, date).status, "Exceptional day");
  assert.equal(
    ruleFor(
      s,
      "2026-09-28",
      HABITS.find((h) => h.id === "quran")!,
    ).target,
    2,
  );
});
test("prayer counts only at five; sleep can exceed eight without penalty", () => {
  const s = fixture(),
    date = "2026-09-13";
  s.logs.push({
    date,
    rules: {},
    data: {
      ...emptyDay(),
      prayers: [true, true, true, true, false],
      bedtime: "23:00",
      wakeTime: "08:30",
    },
  });
  assert.equal(habitValue(s, date, "prayer"), 4);
  assert.equal(scoreDay(s, date).minimum, 1);
  assert.equal(sleepHours("23:00", "08:30"), 9.5);
  assert.equal(
    achievement(9.5, { minimum: 7, target: 7, maximum: null }, "sleep"),
    "target",
  );
});
test("wake window has inclusive flexible endpoints", () => {
  for (const time of ["08:00", "08:01", "08:59", "09:00"]) {
    const s = fixture();
    s.logs.push({
      date: "2026-09-27",
      rules: {},
      data: { ...emptyDay(), wakeTime: time },
    });
    assert.equal(habitValue(s, "2026-09-27", "wake"), 1);
  }
});
test("historical rule snapshot survives settings changes", () => {
  const s = fixture();
  s.logs.push({
    date: "2026-09-27",
    rules: { quran: { minimum: 1, target: 2, maximum: null } },
    data: emptyDay(),
  });
  s.settings.targets.quran = { minimum: 2, target: 4, maximum: null };
  assert.equal(
    ruleFor(
      s,
      "2026-09-27",
      HABITS.find((h) => h.id === "quran")!,
    ).target,
    2,
  );
  assert.equal(
    ruleFor(
      s,
      "2026-09-28",
      HABITS.find((h) => h.id === "quran")!,
    ).target,
    4,
  );
});
for (const count of [0, 1, 28, 35, 60, 69, 70])
  test(`EPS ${count}/70 completion`, () => {
    const s = fixture();
    for (let i = 0; i < count; i++)
      s.videos[i].completedDate = addDays(
        s.settings.startDate,
        Math.floor(i / 2),
      );
    const stats = epsStats(s, "2026-10-17");
    assert.equal(stats.count, count);
    assert.equal(stats.remaining, 70 - count);
    assert.equal(stats.hours, count * 2);
    assert.equal(
      activeHabits(s, "2026-10-18").some((h) => h.id === "eps"),
      count < 70,
    );
    if (count === 70) {
      assert.equal(scoreDay(s, "2026-10-18").total, 6);
      assert.equal(stats.status, "Completed");
      assert.equal(scoreDay(s, "2026-10-17").total, 7);
    }
  });
for (const type of ["sport", "coursera"] as const)
  test(`${type} weekly quota stays open until week ends`, () => {
    const s = fixture();
    assert.equal(weeklyScore(s, "2026-09-14", type).active, false);
    assert.equal(weeklyScore(s, "2026-10-19", type).status, "Week in progress");
    for (let i = 0; i < 2; i++)
      s.sessions.push({
        id: `${i}`,
        date: addDays("2026-10-19", i),
        type,
        name: "Session",
        module: "",
        task: "",
        minutes: 60,
        notes: "",
      });
    assert.equal(
      weeklyScore(s, "2026-10-19", type, "2026-10-21").status,
      "Minimum achieved",
    );
    s.sessions.push({ ...s.sessions[0], id: "third", date: "2026-10-22" });
    assert.equal(
      weeklyScore(s, "2026-10-19", type, "2026-10-23").status,
      "Target achieved",
    );
    assert.equal(
      weeklyScore(s, "2026-10-26", type, "2026-11-02").status,
      "Missed",
    );
    assert.equal(weeklyScore(s, "2026-10-19", type, "2026-10-19").value, 1);
  });
test("week boundary preference works", () => {
  assert.deepEqual(weekBounds("2026-10-18", 1), {
    start: "2026-10-12",
    end: "2026-10-18",
  });
  assert.deepEqual(weekBounds("2026-10-18", 0), {
    start: "2026-10-18",
    end: "2026-10-24",
  });
});
test("streak skips inactive days and keeps yesterday alive during unfinished today", () => {
  const s = fixture();
  for (const date of ["2026-09-27", "2026-09-28"])
    s.logs.push({ date, rules: {}, data: { ...emptyDay(), quran: 1 } });
  assert.deepEqual(streak(s, "quran", "2026-09-29"), {
    current: 2,
    longest: 2,
  });
  assert.deepEqual(streak(s, "quran", "2026-09-30"), {
    current: 0,
    longest: 2,
  });
  assert.deepEqual(streak(s, "quran", "2026-09-26"), {
    current: 0,
    longest: 0,
  });
});
test("zero progress is honestly represented; future days excluded from aggregates", () => {
  const s = fixture();
  assert.equal(aggregate(s, s.settings.startDate, "2026-09-12").days, 0);
  assert.equal(epsStats(s, "2026-09-12").forecast, null);
  assert.equal(dayData(s, "2026-09-13").selfControl, null);
  assert.equal(aggregate(s, s.settings.startDate, "2026-11-15").days, 60);
});
test("input validation rejects malformed times, quantities, and fixed-rule changes", () => {
  assert.equal(dayPatch.safeParse({ prayers: [true] }).success, false);
  assert.equal(dayPatch.safeParse({ istighfar: -1 }).success, false);
  assert.equal(dayPatch.safeParse({ wakeTime: "27:99" }).success, false);
  assert.equal(
    settingsSchema.safeParse({
      ...DEFAULT_SETTINGS,
      targets: { eps: { minimum: 2, target: 3, maximum: 4 } },
    }).success,
    false,
  );
});
