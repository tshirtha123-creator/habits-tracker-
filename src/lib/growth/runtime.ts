import { addDays, datesBetween, difference, weekBounds } from "../dates";
import type {
  Activity,
  ActivityRule,
  Entry,
  Goal,
  GrowthState,
  Program,
} from "./types";
export function programStatus(p: Program, date: string) {
  return p.status === "archived"
    ? "archived"
    : p.status === "draft"
      ? "draft"
      : (p.completedOn && date >= p.completedOn) ||
          (p.endDate && date > p.endDate)
        ? "completed"
        : date < p.startDate
          ? "upcoming"
          : "active";
}
export function getEffectiveRule(
  rules: ActivityRule[],
  activityId: string,
  date: string,
) {
  const versions = rules
    .filter((r) => r.activityId === activityId && r.validFrom <= date)
    .toSorted(
      (a, b) =>
        b.validFrom.localeCompare(a.validFrom) ||
        b.priority - a.priority ||
        b.id.localeCompare(a.id),
    );
  const scopes = new Map<string, ActivityRule>();
  for (const r of versions)
    if (!scopes.has(r.programId ?? "standalone"))
      scopes.set(r.programId ?? "standalone", r);
  return (
    [...scopes.values()]
      .filter((r) => r.enabled && (!r.endDate || date <= r.endDate))
      .sort(
        (a, b) =>
          b.priority - a.priority ||
          b.validFrom.localeCompare(a.validFrom) ||
          b.id.localeCompare(a.id),
      )[0] ?? null
  );
}
export function periodBounds(r: ActivityRule, date: string, weekStart: 0 | 1) {
  const bounds =
    r.frequency === "weekly"
      ? weekBounds(date, weekStart)
      : r.frequency === "monthly"
        ? {
            start: date.slice(0, 7) + "-01",
            end: addDays(
              new Date(
                Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 1),
              )
                .toISOString()
                .slice(0, 10),
              -1,
            ),
          }
        : { start: date, end: date };
  return {
    start: bounds.start < r.startDate ? r.startDate : bounds.start,
    end: r.endDate && r.endDate < bounds.end ? r.endDate : bounds.end,
  };
}
export function getActivityRuntimeState(
  a: Activity,
  r: ActivityRule | null,
  date: string,
  completedBefore = 0,
  p?: Program,
) {
  let state:
    | "active_required"
    | "active_optional"
    | "bonus"
    | "completed"
    | "archived"
    | "inactive" = "inactive";
  if (
    (a.archivedOn && date >= a.archivedOn) ||
    a.archivePeriods?.some(
      (p) => date >= p.from && (!p.until || date < p.until),
    )
  )
    state = "archived";
  else if (
    (a.completedOn && date > a.completedOn) ||
    (r?.total && completedBefore >= r.total)
  )
    state = a.archiveAfterCompletion ? "archived" : "completed";
  else if (
    r?.enabled &&
    date >= a.createdOn &&
    (!r.endDate || date <= r.endDate) &&
    (!p ||
      (!["draft"].includes(p.status) &&
        !(p.status === "archived" && p.completedOn && date >= p.completedOn) &&
        date >= p.startDate &&
        (!p.endDate || date <= p.endDate) &&
        (!p.completedOn || date <= p.completedOn)))
  ) {
    const scheduled =
      r.frequency === "weekdays"
        ? r.weekdays.includes(new Date(date + "T12:00Z").getUTCDay())
        : r.frequency === "custom"
          ? r.dates.includes(date)
          : r.frequency === "once"
            ? date === r.startDate
            : true;
    if (date < r.startDate) state = r.earlyAccess ? "bonus" : "inactive";
    else if (scheduled)
      state =
        r.required && r.frequency !== "manual" && a.type !== "measurement"
          ? "active_required"
          : "active_optional";
  }
  const required = state === "active_required",
    periodic = r?.frequency === "weekly" || r?.frequency === "monthly";
  return {
    state,
    canLog: ["active_required", "active_optional", "bonus"].includes(state),
    affectsMinimumScore: required && !periodic,
    affectsTargetScore: required && !periodic,
    officialStreakActive: required,
    effectiveRule: r,
    displayLabel: {
      active_required: "Required",
      active_optional: "Optional",
      bonus: "Bonus",
      completed: "Completed",
      archived: "Archived",
      inactive: "Not scheduled",
    }[state],
  };
}
export function entryValue(a: Activity, e: Entry, r: ActivityRule) {
  if (a.type === "boolean") return e.value ? 1 : 0;
  if (a.type === "checklist")
    return new Set(e.checked.filter((i) => a.checklist.includes(i))).size;
  if (a.type === "duration") return e.minutes;
  if (a.type === "session" || a.type === "frequency") return 1;
  if (a.type === "time") {
    if (!e.time) return 0;
    return r.timeStart <= r.timeEnd
      ? Number(e.time >= r.timeStart && e.time <= r.timeEnd)
      : Number(e.time >= r.timeStart || e.time <= r.timeEnd);
  }
  return e.value;
}
export function evaluateActivity(
  s: GrowthState,
  a: Activity,
  date: string,
  asOf = date,
) {
  const own = s.entries.filter((e) => e.activityId === a.id);
  const daily = own.filter((e) => e.date === date);
  const r =
    daily.find((e) => e.rule)?.rule ?? getEffectiveRule(s.rules, a.id, date);
  const before =
    (s.totals[a.id] ?? 0) +
    own.filter((e) => e.date < date).reduce((v, e) => v + e.value, 0);
  const runtime = getActivityRuntimeState(
    a,
    r,
    date,
    before,
    s.programs.find((p) => p.id === r?.programId),
  );
  if (!r)
    return {
      ...runtime,
      rule: null,
      value: 0,
      minimum: false,
      target: false,
      status: "Inactive",
      period: { start: date, end: date },
      pending: false,
    };
  const period = periodBounds(r, date, s.preferences.weekStart);
  const values = own.filter(
    (e) =>
      e.date >= period.start &&
      e.date <= period.end &&
      e.date <= date &&
      e.date >= r.startDate,
  );
  const applicable = runtime.state === "bonus" ? daily : values;
  const value = applicable.reduce(
    (v, e) => v + entryValue(a, e, e.rule ?? r),
    0,
  );
  const remaining = r.total ? Math.max(0, r.total - before) : Infinity;
  const minimum = value >= Math.min(r.minimum, remaining),
    target = value >= Math.min(r.target, remaining);
  const pending =
    (r.frequency === "weekly" || r.frequency === "monthly") &&
    asOf <= period.end;
  const status = !runtime.canLog
    ? runtime.displayLabel
    : !runtime.affectsMinimumScore &&
        runtime.state !== "active_required" &&
        !value
      ? runtime.state === "bonus"
        ? "Bonus available"
        : "Optional"
      : date > asOf
        ? "Planned"
        : target
          ? value > r.target
            ? "Exceeded target"
            : "Target achieved"
          : minimum
            ? "Minimum achieved"
            : pending || date === asOf
              ? "In progress"
              : "Missed";
  return {
    ...runtime,
    rule: r,
    value,
    minimum,
    target,
    status,
    period,
    pending,
  };
}
export function calculateScores(s: GrowthState, date: string, asOf = date) {
  const evaluated = s.activities.map((a) => ({
    activity: a,
    ...evaluateActivity(s, a, date, asOf),
  }));
  const core = evaluated.filter((e) => e.affectsMinimumScore);
  const min = core.filter((e) => e.minimum).length,
    tar = core.filter((e) => e.target).length;
  const bonus = evaluated.filter(
    (e) => ["bonus", "active_optional"].includes(e.state) && e.value > 0,
  ).length;
  return {
    evaluated,
    total: core.length,
    minimum: min,
    target: tar,
    minimumPct: core.length ? Math.round((min / core.length) * 100) : 0,
    targetPct: core.length ? Math.round((tar / core.length) * 100) : 0,
    bonus,
    label: !core.length
      ? "No obligations"
      : min < core.length
        ? "In progress"
        : tar === core.length
          ? bonus
            ? "Exceptional day"
            : "Target day"
          : "Minimum day",
  };
}
export function calculateStreak(
  s: GrowthState,
  a: Activity,
  from: string,
  to: string,
) {
  let current = 0,
    longest = 0;
  const periods = new Set<string>();
  for (const d of datesBetween(from, to)) {
    const e = evaluateActivity(s, a, d, to);
    if (!e.officialStreakActive || !e.rule) continue;
    const periodic =
      e.rule.frequency === "weekly" || e.rule.frequency === "monthly";
    if (periodic && (d !== e.period.end || periods.has(e.period.start)))
      continue;
    periods.add(e.period.start);
    if (e.minimum) {
      current++;
      longest = Math.max(longest, current);
    } else if (d !== to && !e.pending) current = 0;
  }
  return { current, longest };
}
export function calculateGoalPace(g: Goal, current: number, asOf: string) {
  const elapsed = Math.max(1, difference(asOf, g.startDate) + 1),
    gained = Math.max(0, current - g.startingValue),
    remaining = Math.max(0, g.target - current),
    pace = gained / elapsed;
  return {
    current,
    remaining,
    elapsed,
    percent: Math.min(
      100,
      Math.max(
        0,
        ((current - g.startingValue) / (g.target - g.startingValue)) * 100,
      ),
    ),
    pace,
    projected:
      remaining === 0
        ? asOf
        : pace
          ? addDays(asOf, Math.ceil(remaining / pace))
          : null,
    remainingHours: (remaining * g.estimatedMinutes) / 60,
  };
}
