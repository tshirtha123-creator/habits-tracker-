export const TRACKING_TYPES = [
  "boolean",
  "counter",
  "quantity",
  "checklist",
  "duration",
  "time",
  "session",
  "frequency",
  "progress",
  "measurement",
  "currency",
  "project",
] as const;
export type TrackingType = (typeof TRACKING_TYPES)[number];
export type Frequency =
  "daily" | "weekly" | "weekdays" | "monthly" | "once" | "custom" | "manual";
export type Activity = {
  id: string;
  name: string;
  description: string;
  categoryId: string | null;
  icon: string;
  color: string;
  type: TrackingType;
  unit: string;
  checklist: string[];
  increments: number[];
  archivedOn: string | null;
  completedOn: string | null;
  archiveAfterCompletion: boolean;
  legacyId?: string;
  createdOn: string;
  archivePeriods?: { from: string; until: string | null }[];
};
export type ActivityRule = {
  id: string;
  activityId: string;
  programId: string | null;
  validFrom: string;
  startDate: string;
  endDate: string | null;
  minimum: number;
  target: number;
  maximum: number | null;
  required: boolean;
  earlyAccess: boolean;
  frequency: Frequency;
  weekdays: number[];
  dates: string[];
  timeStart: string;
  timeEnd: string;
  priority: number;
  total: number | null;
  estimatedMinutes: number;
  enabled: boolean;
};
export type Entry = {
  id: string;
  activityId: string;
  date: string;
  ruleId: string | null;
  rule: ActivityRule | null;
  value: number;
  minutes: number;
  time: string;
  checked: string[];
  notes: string;
  subtype: string;
  createdAt?: string;
};
export type Program = {
  id: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string | null;
  status: "draft" | "upcoming" | "active" | "completed" | "archived";
  color: string;
  icon: string;
  completedOn: string | null;
  legacy: boolean;
};
export type Phase = {
  id: string;
  programId: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
};
export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  order: number;
  archived: boolean;
};
export type Goal = {
  id: string;
  name: string;
  description: string;
  categoryId: string | null;
  activityId: string | null;
  programId: string | null;
  startDate: string;
  deadline: string | null;
  unit: string;
  startingValue: number;
  target: number;
  estimatedMinutes: number;
  desiredPace: number;
  status: "active" | "completed" | "archived";
  legacy: boolean;
};
export type GoalProgress = {
  id: string;
  goalId: string;
  date: string;
  value: number;
  notes: string;
};
export type Project = {
  id: string;
  name: string;
  description: string;
  categoryId: string | null;
  programId: string | null;
  startDate: string;
  deadline: string | null;
  status: "active" | "completed" | "archived";
  manualProgress: number | null;
  notes: string;
  legacy: boolean;
};
export type ProjectItem = {
  id: string;
  projectId: string;
  parentId: string | null;
  name: string;
  kind: "milestone" | "task";
  completed: boolean;
};
export type WorkSession = {
  id: string;
  projectId: string;
  date: string;
  minutes: number;
  task: string;
  notes: string;
};
export type GrowthReview = {
  id: string;
  kind: "weekly" | "monthly" | "program";
  startDate: string;
  endDate: string;
  programId: string | null;
  good: string;
  difficult: string;
  learned: string;
  improve: string;
  priority: string;
};
export type Template = {
  id: string;
  name: string;
  activity: Activity;
  rule: ActivityRule;
};
export type Preferences = {
  timezone: string;
  dateFormat: "iso" | "local";
  dashboard: "overview" | "today";
  weekStart: 0 | 1;
};
export type GrowthState = {
  activities: Activity[];
  rules: ActivityRule[];
  programs: Program[];
  phases: Phase[];
  categories: Category[];
  entries: Entry[];
  goals: Goal[];
  goalProgress: GoalProgress[];
  projects: Project[];
  projectItems: ProjectItem[];
  workSessions: WorkSession[];
  reviews: GrowthReview[];
  templates: Template[];
  preferences: Preferences;
  totals: Record<string, number>;
  goalTotals: Record<string, number>;
  from: string;
  to: string;
};
export const OWNER_ID = "00000000-0000-4000-8000-000000000001";
export const LEGACY_PROGRAM_ID = "00000000-0000-4000-8000-000000000060";
export const emptyGrowth = (): GrowthState => ({
  activities: [],
  rules: [],
  programs: [],
  phases: [],
  categories: [],
  entries: [],
  goals: [],
  goalProgress: [],
  projects: [],
  projectItems: [],
  workSessions: [],
  reviews: [],
  templates: [],
  preferences: {
    timezone: "Africa/Casablanca",
    dateFormat: "local",
    dashboard: "overview",
    weekStart: 1,
  },
  totals: {},
  goalTotals: {},
  from: "",
  to: "",
});
