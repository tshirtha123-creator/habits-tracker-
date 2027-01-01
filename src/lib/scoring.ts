
import { TOTAL_DAYS } from "@/config/challenge";
import { HABITS } from "@/config/habits";
import { addDays, datesBetween, sleepHours, weekBounds } from "./dates";
import type { AppState, DayData, Habit, HabitId, Rule } from "./types";
import { getHabitRuntimeState } from "./habit-state";
export const emptyDay = (): DayData => ({
  prayers: [false, false, false, false, false],
  istighfar: 0,
  selfControl: null,
  bedtime: "",
  wakeTime: "",
  quran: 0,
  product: 0,
  note: "",
});
export function dayData(state: AppState, date: string): DayData {
  return state.logs.find((l) => l.date === date)?.data ?? emptyDay();
}
export function ruleFor(state: AppState, date: string, habit: Habit): Rule {
  const rule =
    state.logs.find((l) => l.date === date)?.rules[habit.id] ??
    state.settings.targets[habit.id] ??
    habit;
  if (habit.id === "eps") {
    const remaining =
      70 -
      state.videos.filter((v) => v.completedDate && v.completedDate < date)
        .length;
    return {
      ...rule,
      minimum: Math.min(rule.minimum, remaining),
      target: Math.min(rule.target, remaining),
    };
  }
  return rule;
}
export function activeHabits(state: AppState, date: string): Habit[] {
  return HABITS.filter((h) => {
    const { state: runtime } = getHabitRuntimeState(h, date, state);
    return runtime === "active_required" || runtime === "active_optional";
  });
}
export function habitValue(state: AppState, date: string, id: HabitId): number {
  const d = dayData(state, date);
  switch (id) {
    case "prayer":
      return d.prayers.filter(Boolean).length;
    case "istighfar":
      return d.istighfar;
    case "spanish":
    case "english":
    case "dataScience":
      return d[id] ? 1 : 0;
    case "selfControl":
      return d.selfControl ? 1 : 0;
    case "sleep":
      return sleepHours(d.bedtime, d.wakeTime);
    case "eps":
      return state.videos.filter((v) => v.completedDate === date).length;
    case "quran":
      return d.quran;
    case "wake":
      return d.wakeTime >= "08:00" && d.wakeTime <= "09:00" ? 1 : 0;
    case "product":
      return d.product;
    default: {
      if (id === "sport" || id === "coursera")
        return weeklyScore(state, date, id).value;
      return state.sessions
        .filter((s) => s.type === id && s.date === date)
        .reduce((sum, s) => sum + s.minutes, 0);
    }
  }
}
export function achievement(value: number, rule: Rule, id?: HabitId) {
  if (value < rule.minimum) return "missed";
  if (value < rule.target) return "minimum";
  if (
    value > rule.target &&
    id !== "sleep" &&
    (rule.maximum === null || rule.maximum > rule.target)
  )
    return "exceeded";
  return "target";
}
export function scoreDay(state: AppState, date: string) {
  const habits = HABITS.filter(
    (h) => getHabitRuntimeState(h, date, state).affectsMinimumScore,
  );
  let minimum = 0,
    target = 0,
    exceeded = 0;
  for (const h of habits) {
    const r = ruleFor(state, date, h);
    const v = habitValue(state, date, h.id);
    if (v >= r.minimum) minimum++;
    if (
      getHabitRuntimeState(h, date, state).affectsTargetScore &&
      v >= r.target
    )
      target++;
    if (achievement(v, r, h.id) === "exceeded") exceeded++;
  }
  const total = habits.length;
  const minimumPct = total ? Math.round((minimum / total) * 100) : 0;
  const targetPct = total ? Math.round((target / total) * 100) : 0;
  const status = !total
    ? "Not started"
    : minimum < total
      ? "In progress"
      : target === total
        ? exceeded || getBonusActivitySummary(state, date).activities > 0
          ? "Exceptional day"
          : "Target day"
        : target >= total / 2
          ? "Good day"
          : "Minimum day";
  return { minimum, target, total, minimumPct, targetPct, status };
}
export function weeklyScore(
  state: AppState,
  date: string,
  id: "sport" | "coursera",
  asOf: string = date,
) {
  const { start, end } = weekBounds(date, state.settings.weekStart);
  const habit = HABITS.find((h) => h.id === id)!;
  const phaseStart = addDays(state.settings.startDate, habit.start - 1);
  const challengeEnd = addDays(state.settings.startDate, TOTAL_DAYS - 1);
  const effectiveEnd = end < challengeEnd ? end : challengeEnd;
  const cutoff = asOf < effectiveEnd ? asOf : effectiveEnd;
  const value = state.sessions.filter(
    (s) =>
      s.type === id &&
      s.date >= start &&
      s.date >= phaseStart &&
      s.date <= cutoff,
  ).length;
  const active =
    getHabitRuntimeState(habit, date, state).affectsWeeklyScore &&
    end >= phaseStart &&
    start <= challengeEnd &&
    asOf >= phaseStart;
  const rule = ruleFor(
    state,
    date,
    HABITS.find((h) => h.id === id)!,
  );
  return {
    value: active ? value : 0,
    ...rule,
    active,
    start,
    end: effectiveEnd,
    closed: asOf > effectiveEnd,
    status: !active
      ? "Not started"
      : value >= rule.target
        ? "Target achieved"
        : value >= rule.minimum
          ? "Minimum achieved"
          : asOf <= effectiveEnd
            ? "Week in progress"
            : value
              ? "Incomplete"
              : "Missed",
  };
}

// A daily activity count is distinct from meeting a required minimum.
// Session habits count actual sessions, never cumulative weekly progress.
export function dailyActivity(state: AppState, date: string, habit: Habit) {
  const sessions = state.sessions.filter(
    (s) => s.date === date && s.type === habit.id,
  );
  const data = dayData(state, date);
  const value =
    habit.frequency === "weekly"
      ? sessions.length
      : habit.id === "wake"
        ? data.wakeTime && data.morningRoutineLogged
          ? 1
          : 0
        : habitValue(state, date, habit.id);
  return {
    value,
    activities: sessions.length || (value > 0 ? 1 : 0),
    minutes:
      habit.id === "product"
        ? data.product
        : sessions.reduce((sum, s) => sum + s.minutes, 0),
    detail: sessions.length
      ? sessions.map((s) => `${s.name} · ${s.minutes}m`).join(", ")
      : habit.id === "wake"
        ? data.wakeTime
        : `${Number(value.toFixed(1))} ${habit.unit}`,
  };
}

export function getBonusActivitySummary(
  state: AppState,
  start: string,
  end = start,
) {
  const entries = datesBetween(start, end).flatMap((date) =>
    HABITS.flatMap((habit) => {
      const runtime = getHabitRuntimeState(habit, date, state);
      if (runtime.state !== "bonus" && runtime.state !== "active_optional")
        return [];
      const activity = dailyActivity(state, date, habit);
      return activity.activities
        ? [{ date, habit, early: runtime.state === "bonus", ...activity }]
        : [];
    }),
  );
  return {
    entries,
    activities: entries.reduce((sum, e) => sum + e.activities, 0),
    minutes: entries.reduce((sum, e) => sum + e.minutes, 0),
    types: [...new Set(entries.map((e) => e.habit.id))],
    byHabit: HABITS.map((habit) => {
      const matching = entries.filter((e) => e.habit.id === habit.id);
      return {
        habit,
        activities: matching.reduce((sum, e) => sum + e.activities, 0),
        value: matching.reduce((sum, e) => sum + e.value, 0),
        minutes: matching.reduce((sum, e) => sum + e.minutes, 0),
        earlyDays: matching.filter((e) => e.early).length,
      };
    }).filter((e) => e.activities > 0),
  };
}

export type MatrixState =
  | "inactive"
  | "future"
  | "bonus_empty"
  | "bonus_completed"
  | "required_missed"
  | "pending"
  | "minimum"
  | "target"
  | "exceeded"
  | "optional_empty"
  | "optional_completed"
  | "completed_program"
  | "weekly";

export function getHabitMatrixState(
  state: AppState,
  date: string,
  habit: Habit,
  asOf: string,
): MatrixState {
  const runtime = getHabitRuntimeState(habit, date, state);
  if (runtime.state === "inactive") return "inactive";
  if (runtime.state === "completed") return "completed_program";
  if (date > asOf) return "future";
  const activity = dailyActivity(state, date, habit);
  if (runtime.state === "bonus")
    return activity.activities ? "bonus_completed" : "bonus_empty";
  if (runtime.state === "active_optional")
    return activity.activities ? "optional_completed" : "optional_empty";
  if (habit.id === "sport" || habit.id === "coursera") {
    const week = weeklyScore(state, date, habit.id, asOf);
    if (week.value >= week.target) return "target";
    if (week.value >= week.minimum) return "minimum";
    return week.closed ? "required_missed" : "weekly";
  }
  const level = achievement(
    habitValue(state, date, habit.id),
    ruleFor(state, date, habit),
    habit.id,
  );
  return level === "missed"
    ? date < asOf
      ? "required_missed"
      : "pending"
    : level;
}
