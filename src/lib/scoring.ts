import { HABITS } from "@/config/habits";
import { addDays, challengeDay, sleepHours, weekBounds } from "./dates";
import type { AppState, DayData, Habit, HabitId, Rule } from "./types";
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
  const day = challengeDay(date, state.settings.startDate);
  if (day < 1 || day > 60) return [];
  const completedBefore = state.videos.filter(
    (v) => v.completedDate && v.completedDate < date,
  ).length;
  return HABITS.filter(
    (h) => day >= h.start && (h.id !== "eps" || completedBefore < 70),
  );
}
export function habitValue(state: AppState, date: string, id: HabitId): number {
  const d = dayData(state, date);
  switch (id) {
    case "prayer":
      return d.prayers.filter(Boolean).length;
    case "istighfar":
      return d.istighfar;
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
      const { start, end } = weekBounds(date, state.settings.weekStart);
      const sessions = state.sessions.filter(
        (s) =>
          s.type === id &&
          (id === "sport" || id === "coursera"
            ? s.date >= start && s.date <= end && s.date <= date
            : s.date === date),
      );
      return id === "sport" || id === "coursera"
        ? sessions.length
        : sessions.reduce((a, s) => a + s.minutes, 0);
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
  const habits = activeHabits(state, date).filter(
    (h) => h.frequency === "daily" && !h.flexible,
  );
  let minimum = 0,
    target = 0,
    exceeded = 0;
  for (const h of habits) {
    const r = ruleFor(state, date, h);
    const v = habitValue(state, date, h.id);
    if (v >= r.minimum) minimum++;
    if (v >= r.target) target++;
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
        ? exceeded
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
  const phaseStart = addDays(state.settings.startDate, 35);
  const challengeEnd = addDays(state.settings.startDate, 59);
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
    end >= phaseStart && start <= challengeEnd && asOf >= phaseStart;
  const rule = ruleFor(
    state,
    date,
    HABITS.find((h) => h.id === id)!,
  );
  return {
    value,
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
