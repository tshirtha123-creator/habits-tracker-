import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  emptyGrowth,
  type Activity,
  type ActivityRule,
  type Entry,
} from "../src/lib/growth/types";
import {
  calculateScores,
  calculateStreak,
  evaluateActivity,
  getEffectiveRule,
  calculateGoalPace,
  programStatus,
} from "../src/lib/growth/runtime";
import { legacyDefinitions, withLegacy } from "../src/lib/growth/legacy";
import { fixture } from "./fixture";
import { emptyDay, scoreDay } from "../src/lib/scoring";
const date = "2026-09-17";
function make(
  type: Activity["type"] = "quantity",
  patch: Partial<ActivityRule> = {},
) {
  const a: Activity = {
    id: randomUUID(),
    name: "Any name",
    description: "",
    type,
    unit: "units",
    categoryId: null,
    color: "#35d3a0",
    icon: "",
    checklist: [],
    increments: [],
    createdOn: "2026-09-01",
    archivedOn: null,
    completedOn: null,
    archiveAfterCompletion: false,
  };
  const r: ActivityRule = {
    id: randomUUID(),
    activityId: a.id,
    programId: null,
    validFrom: "2026-09-01",
    startDate: "2026-09-01",
    endDate: null,
    minimum: 10,
    target: 20,
    maximum: null,
    required: true,
    earlyAccess: false,
    frequency: "daily",
    weekdays: [],
    dates: [],
    timeStart: "08:00",
    timeEnd: "09:00",
    priority: 10,
    total: null,
    estimatedMinutes: 0,
    enabled: true,
    ...patch,
  };
  const s = { ...emptyGrowth(), activities: [a], rules: [r] };
  return { a, r, s };
}
function entry(
  a: Activity,
  r: ActivityRule,
  value: number,
  patch: Partial<Entry> = {},
): Entry {
  return {
    id: randomUUID(),
    activityId: a.id,
    date,
    ruleId: r.id,
    rule: r,
    value,
    minutes: 0,
    time: "",
    checked: [],
    notes: "",
    subtype: "",
    ...patch,
  };
}
test("HR duration creation evaluates minimum and target without name dispatch", () => {
  const { a, r, s } = make("duration", { minimum: 60, target: 120 });
  a.name = "Prepare HR Interview";
  s.entries = [entry(a, r, 0, { minutes: 60 })];
  assert.equal(calculateScores(s, date).minimumPct, 100);
  assert.equal(calculateScores(s, date).targetPct, 0);
  s.entries[0].minutes = 120;
  assert.equal(calculateScores(s, date).targetPct, 100);
});
test("Concours quantity and unlimited overachievement never increase tomorrow targets", () => {
  const { a, r, s } = make("quantity", {
    minimum: 20,
    target: 40,
    maximum: 60,
  });
  s.entries = [entry(a, r, 100)];
  assert.equal(evaluateActivity(s, a, date).status, "Exceeded target");
  assert.equal(calculateScores(s, date).targetPct, 100);
  assert.equal(evaluateActivity(s, a, "2026-09-18").rule?.minimum, 20);
});
test("3 of 4 checklist validates unique configured items", () => {
  const { a, r, s } = make("checklist", { minimum: 3, target: 4 });
  a.checklist = ["Bed", "Shower", "Breakfast", "Plan"];
  s.entries = [
    entry(a, r, 0, {
      checked: ["Bed", "Bed", "Shower", "Breakfast", "Unknown"],
    }),
  ];
  assert.equal(evaluateActivity(s, a, date).value, 3);
  assert.equal(calculateScores(s, date).minimumPct, 100);
  assert.equal(calculateScores(s, date).targetPct, 0);
});
test("weekly sessions exclude preactivation bonus and stay pending until closed", () => {
  const { a, r, s } = make("session", {
    frequency: "weekly",
    startDate: date,
    earlyAccess: true,
    minimum: 2,
    target: 3,
  });
  s.entries = [entry(a, r, 1, { date: "2026-09-16" }), entry(a, r, 1)];
  assert.equal(evaluateActivity(s, a, date).value, 1);
  assert.equal(evaluateActivity(s, a, date).status, "In progress");
  assert.equal(calculateScores(s, date).total, 0);
  assert.equal(
    evaluateActivity(s, a, "2026-09-20", "2026-09-21").status,
    "Missed",
  );
  s.preferences.weekStart = 0;
  assert.equal(evaluateActivity(s, a, date).period.end, "2026-09-19");
});
test("optional and bonus never reduce or rescue core", () => {
  const { a, r, s } = make();
  const b = { ...a, id: randomUUID() };
  const br = { ...r, id: randomUUID(), activityId: b.id, required: false };
  s.activities.push(b);
  s.rules.push(br);
  s.entries = [entry(b, br, 100)];
  assert.equal(calculateScores(s, date).total, 1);
  assert.equal(calculateScores(s, date).minimumPct, 0);
  assert.equal(calculateScores(s, date).bonus, 1);
  br.required = true;
  br.startDate = "2026-10-01";
  br.earlyAccess = true;
  assert.equal(evaluateActivity(s, b, date).state, "bonus");
  assert.equal(calculateScores(s, date).total, 1);
});
test("January change never changes September including unlogged dates", () => {
  const { a, r, s } = make("quantity", { minimum: 10, target: 10 });
  s.entries = [entry(a, r, 15)];
  s.rules.push({
    ...r,
    id: randomUUID(),
    validFrom: "2027-01-01",
    startDate: "2027-01-01",
    minimum: 30,
    target: 30,
  });
  assert.equal(evaluateActivity(s, a, date).target, true);
  assert.equal(getEffectiveRule(s.rules, a.id, "2026-09-18")?.target, 10);
  assert.equal(getEffectiveRule(s.rules, a.id, "2027-01-01")?.target, 30);
});
test("priority resolves overlapping programs without double counting", () => {
  const { a, r, s } = make();
  s.rules.push({ ...r, id: randomUUID(), priority: 20, target: 30 });
  assert.equal(calculateScores(s, date).total, 1);
  assert.equal(getEffectiveRule(s.rules, a.id, date)?.target, 30);
});
test("rename preserves ID, records, and historical scoring; archive only affects later dates", () => {
  const { a, r, s } = make();
  s.entries = [entry(a, r, 20)];
  const id = a.id;
  a.name = "Renamed entirely";
  assert.equal(a.id, id);
  assert.equal(calculateScores(s, date).minimumPct, 100);
  a.archivedOn = "2026-09-18";
  assert.equal(calculateScores(s, date).total, 1);
  assert.equal(calculateScores(s, "2026-09-18").total, 0);
  a.archivedOn = null;
  assert.equal(evaluateActivity(s, a, "2026-09-18").canLog, true);
});
test("completed progress goal remains required on last day then retires", () => {
  const { a, r, s } = make("progress", { minimum: 1, target: 2, total: 3 });
  s.entries = [entry(a, r, 2, { date: "2026-09-16" }), entry(a, r, 1)];
  assert.equal(evaluateActivity(s, a, date).target, true);
  assert.equal(calculateScores(s, date).total, 1);
  assert.equal(evaluateActivity(s, a, "2026-09-18").state, "completed");
  assert.equal(calculateScores(s, "2026-09-18").total, 0);
});
test("streak excludes early work and permits unfinished today", () => {
  const { a, r, s } = make("quantity", {
    startDate: "2026-09-16",
    earlyAccess: true,
    minimum: 1,
    target: 2,
  });
  s.entries = [
    entry(a, r, 1, { date: "2026-09-15" }),
    entry(a, r, 1, { date: "2026-09-16" }),
  ];
  assert.deepEqual(calculateStreak(s, a, "2026-09-14", date), {
    current: 1,
    longest: 1,
  });
});
test("overnight time window, manual measurement, custom schedule, and monthly period", () => {
  const { a, r, s } = make("time", {
    minimum: 1,
    target: 1,
    timeStart: "23:00",
    timeEnd: "02:00",
  });
  s.entries = [entry(a, r, 0, { time: "00:30" })];
  assert.equal(evaluateActivity(s, a, date).target, true);
  a.type = "measurement";
  assert.equal(calculateScores(s, date).total, 0);
  a.type = "quantity";
  r.frequency = "custom";
  r.dates = ["2026-09-18"];
  assert.equal(evaluateActivity(s, a, date).canLog, false);
  r.frequency = "monthly";
  assert.equal(evaluateActivity(s, a, date).period.end, "2026-09-30");
});
test("savings goal pace and remaining amount", () => {
  const g = {
    id: randomUUID(),
    name: "Savings",
    description: "",
    categoryId: null,
    activityId: null,
    programId: null,
    startDate: "2026-09-01",
    deadline: null,
    unit: "MAD",
    startingValue: 0,
    target: 20000,
    estimatedMinutes: 0,
    desiredPace: 0,
    status: "active" as const,
    legacy: false,
  };
  const p = calculateGoalPace(g, 5000, "2026-09-10");
  assert.equal(p.percent, 25);
  assert.equal(p.remaining, 15000);
  assert.equal(p.pace, 500);
});
test("original challenge boundaries match old core scoring and continues after Day 60", () => {
  const old = fixture();
  for (const d of [
    "2026-09-13",
    "2026-09-26",
    "2026-09-27",
    "2026-10-17",
    "2026-10-18",
    "2026-11-11",
    "2026-11-12",
  ]) {
    const defs = legacyDefinitions(old);
    const s = withLegacy(
      {
        ...emptyGrowth(),
        ...defs,
        programs: [defs.program],
        phases: defs.phases,
      },
      old,
    );
    assert.equal(calculateScores(s, d).total, scoreDay(old, d).total, d);
    if (d === "2026-11-12")
      assert.equal(programStatus(defs.program, d), "completed");
  }
});
test("original historical values and rule snapshots yield identical core percentages", () => {
  const old = fixture();
  old.logs.push({
    date: "2026-09-17",
    data: {
      ...emptyDay(),
      prayers: [true, true, true, true, true],
      istighfar: 1200,
      selfControl: true,
      bedtime: "00:00",
      wakeTime: "08:00",
    },
    rules: { istighfar: { minimum: 1000, target: 1100, maximum: null } },
  });
  old.videos[0].completedDate = date;
  const defs = legacyDefinitions(old);
  const s = withLegacy(
    {
      ...emptyGrowth(),
      activities: defs.activities,
      rules: defs.rules,
      programs: [defs.program],
    },
    old,
  );
  assert.equal(
    calculateScores(s, date).minimumPct,
    scoreDay(old, date).minimumPct,
  );
  assert.equal(
    calculateScores(s, date).targetPct,
    scoreDay(old, date).targetPct,
  );
});
