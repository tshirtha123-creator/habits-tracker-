export type HabitId =
  | "prayer"
  | "istighfar"
  | "selfControl"
  | "sleep"
  | "spanish"
  | "english"
  | "dataScience"
  | "eps"
  | "quran"
  | "wake"
  | "product"
  | "sport"
  | "coursera"
  | "web"
  | "accounting";
export type Rule = { minimum: number; target: number; maximum: number | null };
export type Habit = Rule & {
  id: HabitId;
  name: string;
  subtitle: string;
  unit: string;
  start: number;
  priority: number;
  color: string;
  frequency: "daily" | "weekly" | "optional";
  allowEarlyAccess: boolean;
  requiredAfterActivation: boolean;
  enabled?: boolean;
};
export type Settings = {
  startDate: string;
  privateLabels: boolean;
  theme: "dark" | "light";
  weekStart: 0 | 1;
  reminders: boolean;
  targets: Partial<Record<HabitId, Rule>>;
};
export type DayData = {
  prayers: boolean[];
  istighfar: number;
  selfControl: boolean | null;
  spanish?: boolean;
  english?: boolean;
  dataScience?: boolean;
  bedtime: string;
  wakeTime: string;
  morningRoutineLogged?: boolean;
  quran: number;
  product: number;
  note: string;
};
export type DailyLog = {
  date: string;
  data: DayData;
  rules: Partial<Record<HabitId, Rule>>;
};
export type Video = {
  id: number;
  category: "EPS" | "Science Education";
  number: number;
  title: string;
  completedDate: string | null;
  notes: string;
};
export type Session = {
  id: string;
  date: string;
  type: "sport" | "coursera" | "web" | "accounting";
  name: string;
  module: string;
  task: string;
  minutes: number;
  notes: string;
};
export type ProjectMilestone = { id: number; name: string; completed: boolean };
export type Review = {
  week: number;
  good: string;
  difficult: string;
  improve: string;
};
export type AppState = {
  settings: Settings;
  logs: DailyLog[];
  videos: Video[];
  sessions: Session[];
  milestones: ProjectMilestone[];
  reviews: Review[];
};
