
import { TOTAL_DAYS } from "@/config/challenge";
import { HABITS } from "@/config/habits";
import { addDays, challengeDay, datesBetween, sleepHours } from "./dates";
import {
  habitValue,
  ruleFor,
  scoreDay,
  getBonusActivitySummary,
} from "./scoring";
import type { AppState, HabitId } from "./types";
import { getHabitRuntimeState } from "./habit-state";
export const average = (numbers: number[]) =>
  numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 0;
export function aggregate(state: AppState, start: string, end: string) {
  const dates = datesBetween(start, end).filter(
    (d) =>
      challengeDay(d, state.settings.startDate) >= 1 &&
      challengeDay(d, state.settings.startDate) <= TOTAL_DAYS,
  );
  const scores = dates.map((d) => scoreDay(state, d));
  const logs = state.logs.filter((l) => l.date >= start && l.date <= end);
  const videos = state.videos.filter(
    (v) =>
      v.completedDate && v.completedDate >= start && v.completedDate <= end,
  );
  const sessions = state.sessions.filter(
    (s) => s.date >= start && s.date <= end,
  );
  return {
    bonus: getBonusActivitySummary(state, start, end),
    minimum: Math.round(average(scores.map((s) => s.minimumPct))),
    target: Math.round(average(scores.map((s) => s.targetPct))),
    minimumDays: scores.filter((s) => s.total > 0 && s.minimum === s.total)
      .length,
    targetDays: scores.filter((s) => s.total > 0 && s.target === s.total)
      .length,
    days: dates.length,
    prayers: logs.reduce(
      (s, l) => s + l.data.prayers.filter(Boolean).length,
      0,
    ),
    istighfar: logs.reduce((s, l) => s + l.data.istighfar, 0),
    quran: logs.reduce((s, l) => s + l.data.quran, 0),
    product: logs.reduce((s, l) => s + l.data.product, 0),
    sleep: average(
      logs
        .filter((l) => l.data.bedtime && l.data.wakeTime)
        .map((l) => sleepHours(l.data.bedtime, l.data.wakeTime)),
    ),
    eps: videos.length,
    sport: sessions.filter((s) => s.type === "sport").length,
    coursera: sessions.filter((s) => s.type === "coursera").length,
    web: sessions
      .filter((s) => s.type === "web")
      .reduce((s, l) => s + l.minutes, 0),
    accounting: sessions.filter((s) => s.type === "accounting").length,
    accountingMinutes: sessions
      .filter((s) => s.type === "accounting")
      .reduce((sum, s) => sum + s.minutes, 0),
  };
}
export function streak(state: AppState, id: HabitId, asOf: string) {
  const h = HABITS.find((h) => h.id === id)!;
  const end =
    asOf < addDays(state.settings.startDate, TOTAL_DAYS - 1)
      ? asOf
      : addDays(state.settings.startDate, TOTAL_DAYS - 1);
  let running = 0,
    longest = 0,
    current = 0;
  for (const date of datesBetween(
    addDays(state.settings.startDate, h.start - 1),
    end,
  )) {
    if (!getHabitRuntimeState(h, date, state).officialStreakActive) continue;
    const met = habitValue(state, date, id) >= ruleFor(state, date, h).minimum;
    if (met) {
      running++;
      longest = Math.max(longest, running);
    } else if (date !== asOf) {
      running = 0;
    }
    current = running;
  }
  return { current, longest };
}
export function habitConsistency(state: AppState, id: HabitId, end: string) {
  const h = HABITS.find((h) => h.id === id)!;
  const dates = datesBetween(state.settings.startDate, end).filter(
    (d) => getHabitRuntimeState(h, d, state).officialStreakActive,
  );
  return dates.length
    ? Math.round(
        (dates.filter(
          (d) => habitValue(state, d, id) >= ruleFor(state, d, h).minimum,
        ).length /
          dates.length) *
          100,
      )
    : 0;
}
export function epsStats(state: AppState, asOf: string) {
  const completed = state.videos.filter(
    (v) => v.completedDate && v.completedDate <= asOf,
  );
  const count = completed.length;
  const remaining = 70 - count;
  const elapsed = Math.max(
    0,
    Math.min(TOTAL_DAYS, challengeDay(asOf, state.settings.startDate)),
  );
  const pace = elapsed ? count / elapsed : 0;
  const daysLeft = Math.max(0, 35 - elapsed);
  const forecast =
    remaining === 0
      ? (completed
          .map((v) => v.completedDate!)
          .sort()
          .at(-1) ?? null)
      : pace > 0
        ? addDays(asOf, Math.ceil(remaining / pace))
        : null;
  return {
    count,
    remaining,
    percentage: Math.round((count / 70) * 100),
    hours: count * 2,
    main: completed.filter((v) => v.category === "EPS").length,
    science: completed.filter((v) => v.category === "Science Education").length,
    pace,
    forecast,
    required: remaining === 0 ? 0 : daysLeft ? remaining / daysLeft : null,
    status:
      count === 70
        ? "Completed"
        : elapsed === 0
          ? "Ready to begin"
          : count >= elapsed * 2
            ? "On track"
            : "Behind target",
  };
}
