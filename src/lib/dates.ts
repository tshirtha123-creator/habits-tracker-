import { CHALLENGE_TIME_ZONE, PHASES, TOTAL_DAYS } from "@/config/challenge";
const DAY = 86_400_000;
export function addDays(date: string, amount: number): string {
  return new Date(Date.parse(date + "T12:00:00Z") + amount * DAY)
    .toISOString()
    .slice(0, 10);
}
export function difference(date: string, start: string): number {
  return Math.round(
    (Date.parse(date + "T12:00:00Z") - Date.parse(start + "T12:00:00Z")) / DAY,
  );
}
const challengeCalendarClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: CHALLENGE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function today(): string {
  return challengeCalendarClock.format(new Date());
}
export function dateInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function challengeDay(date: string, start: string): number {
  return difference(date, start) + 1;
}
export function phaseForDay(day: number) {
  return PHASES.find((p) => day >= p.start && day <= p.end) ?? null;
}
export function challengeStatus(date: string, start: string) {
  const day = challengeDay(date, start);
  return {
    day,
    status: day < 1 ? "upcoming" : day > TOTAL_DAYS ? "completed" : "active",
    phase: phaseForDay(day),
    elapsed: Math.max(0, Math.min(TOTAL_DAYS, day)),
    remaining: Math.max(0, TOTAL_DAYS - Math.max(0, day)),
    end: addDays(start, TOTAL_DAYS - 1),
  };
}
export function formatDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) {
  return new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
}
export function weekBounds(date: string, weekStart: 0 | 1 = 1) {
  const weekday = new Date(date + "T12:00:00Z").getUTCDay();
  const start = addDays(date, -((weekday - weekStart + 7) % 7));
  return { start, end: addDays(start, 6) };
}
export function datesBetween(start: string, end: string): string[] {
  return Array.from(
    { length: Math.max(0, difference(end, start) + 1) },
    (_, i) => addDays(start, i),
  );
}
export function sleepHours(bedtime: string, wakeTime: string): number {
  if (!bedtime || !wakeTime) return 0;
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return ((mins(wakeTime) - mins(bedtime) + 1440) % 1440) / 60;
}
