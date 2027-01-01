
import { TOTAL_DAYS } from "@/config/challenge";
import { challengeDay, phaseForDay } from "./dates";
import type { AppState, Habit } from "./types";

export type HabitState =
  "active_required" | "active_optional" | "bonus" | "completed" | "inactive";

// Evaluate the selected date, never the current phase. EPS stays required on
// its final completion day and retires from the following day's denominator.
export function getHabitRuntimeState(
  habit: Habit,
  date: string,
  progress: Pick<AppState, "settings"> & Partial<Pick<AppState, "videos">>,
) {
  const day = challengeDay(date, progress.settings.startDate);
  let state: HabitState;
  if (day < 1 || day > TOTAL_DAYS || habit.enabled === false) state = "inactive";
  else if (
    habit.id === "eps" &&
    (progress.videos ?? []).filter(
      (v) => v.completedDate && v.completedDate < date,
    ).length >= 70
  )
    state = "completed";
  else if (day < habit.start)
    state = habit.allowEarlyAccess ? "bonus" : "inactive";
  else
    state = habit.requiredAfterActivation
      ? "active_required"
      : "active_optional";
  const required = state === "active_required";
  const daily = required && habit.frequency === "daily";
  return {
    state,
    affectsMinimumScore: daily,
    affectsTargetScore: daily,
    affectsWeeklyScore: required && habit.frequency === "weekly",
    canLog: state === "bonus" || state === "active_optional" || required,
    officialStreakActive: daily,
    activationDay: habit.start,
    activationPhase: phaseForDay(habit.start)?.id,
    label:
      state === "bonus"
        ? `Bonus · Activates Day ${habit.start}`
        : state === "active_optional"
          ? "Optional"
          : state === "completed"
            ? "Program completed"
            : required
              ? "Active required"
              : "Unavailable",
  };
}
