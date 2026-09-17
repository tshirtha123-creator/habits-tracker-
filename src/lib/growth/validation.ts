import { z } from "zod";
import { dateSchema } from "../validation";
import { TRACKING_TYPES } from "./types";
const id = z.uuid(),
  ref = id.nullable(),
  name = z.string().trim().min(1).max(200),
  note = z.string().max(10000),
  n = z.number().finite().min(0).max(1e12),
  time = z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/),
  color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const activitySchema = z.object({
  id,
  name,
  description: note,
  categoryId: ref,
  icon: z.string().max(32),
  color,
  type: z.enum(TRACKING_TYPES),
  unit: z.string().max(50),
  checklist: z
    .array(name)
    .max(100)
    .refine(
      (a) => new Set(a).size === a.length,
      "Checklist items must be unique",
    ),
  increments: z.array(n.positive()).max(12),
  archivedOn: dateSchema.nullable(),
  completedOn: dateSchema.nullable(),
  archiveAfterCompletion: z.boolean(),
  legacyId: z.string().max(40).optional(),
  createdOn: dateSchema,
});
export const ruleSchema = z
  .object({
    id,
    activityId: id,
    programId: ref,
    validFrom: dateSchema,
    startDate: dateSchema,
    endDate: dateSchema.nullable(),
    minimum: n,
    target: n.positive(),
    maximum: n.nullable(),
    required: z.boolean(),
    earlyAccess: z.boolean(),
    frequency: z.enum([
      "daily",
      "weekly",
      "weekdays",
      "monthly",
      "once",
      "custom",
      "manual",
    ]),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    dates: z.array(dateSchema).max(366),
    timeStart: time,
    timeEnd: time,
    priority: z.number().int().min(0).max(1000),
    total: n.positive().nullable(),
    estimatedMinutes: n,
    enabled: z.boolean(),
  })
  .refine(
    (r) =>
      r.minimum <= r.target && (r.maximum === null || r.maximum >= r.target),
    "Minimum must be ≤ target ≤ maximum",
  )
  .refine((r) => !r.endDate || r.endDate >= r.startDate, "End precedes start")
  .refine(
    (r) => r.frequency !== "weekdays" || r.weekdays.length > 0,
    "Select weekdays",
  )
  .refine(
    (r) => r.frequency !== "custom" || r.dates.length > 0,
    "Enter schedule dates",
  );
export const entrySchema = z.object({
  id,
  activityId: id,
  date: dateSchema,
  value: n,
  minutes: n.max(1440),
  time,
  checked: z.array(name).max(100),
  notes: note,
  subtype: z.string().max(200),
});
export const programSchema = z
  .object({
    id,
    name,
    description: note,
    startDate: dateSchema,
    endDate: dateSchema.nullable(),
    status: z.enum(["draft", "upcoming", "active", "completed", "archived"]),
    color,
    icon: z.string().max(32),
    completedOn: dateSchema.nullable(),
    legacy: z.boolean(),
  })
  .refine((p) => !p.endDate || p.endDate >= p.startDate, "End precedes start");
export const phaseSchema = z
  .object({
    id,
    programId: id,
    name,
    description: note,
    startDate: dateSchema,
    endDate: dateSchema,
  })
  .refine((p) => p.endDate >= p.startDate, "End precedes start");
export const categorySchema = z.object({
  id,
  name,
  icon: z.string().max(32),
  color,
  order: z.number().int().min(0).max(10000),
  archived: z.boolean(),
});
export const goalSchema = z
  .object({
    id,
    name,
    description: note,
    categoryId: ref,
    activityId: ref,
    programId: ref,
    startDate: dateSchema,
    deadline: dateSchema.nullable(),
    unit: z.string().max(50),
    startingValue: n,
    target: n.positive(),
    estimatedMinutes: n,
    desiredPace: n,
    status: z.enum(["active", "completed", "archived"]),
    legacy: z.boolean(),
  })
  .refine(
    (g) => g.target > g.startingValue,
    "Target must exceed starting value",
  )
  .refine(
    (g) => !g.deadline || g.deadline >= g.startDate,
    "Deadline precedes start",
  );
export const goalProgressSchema = z.object({
  id,
  goalId: id,
  date: dateSchema,
  value: z.number().finite().min(-1e12).max(1e12),
  notes: note,
});
export const projectSchema = z
  .object({
    id,
    name,
    description: note,
    categoryId: ref,
    programId: ref,
    startDate: dateSchema,
    deadline: dateSchema.nullable(),
    status: z.enum(["active", "completed", "archived"]),
    manualProgress: n.max(100).nullable(),
    notes: note,
    legacy: z.boolean(),
  })
  .refine(
    (p) => !p.deadline || p.deadline >= p.startDate,
    "Deadline precedes start",
  );
export const itemSchema = z.object({
  id,
  projectId: id,
  parentId: ref,
  name,
  kind: z.enum(["milestone", "task"]),
  completed: z.boolean(),
});
export const workSchema = z.object({
  id,
  projectId: id,
  date: dateSchema,
  minutes: n.positive().max(1440),
  task: z.string().max(500),
  notes: note,
});
export const reviewSchema = z
  .object({
    id,
    kind: z.enum(["weekly", "monthly", "program"]),
    startDate: dateSchema,
    endDate: dateSchema,
    programId: ref,
    good: note,
    difficult: note,
    learned: note,
    improve: note,
    priority: note,
  })
  .refine((r) => r.endDate >= r.startDate, "End precedes start");
export const preferencesSchema = z.object({
  timezone: z.string().refine((t) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: t });
      return true;
    } catch {
      return false;
    }
  }, "Unknown timezone"),
  dateFormat: z.enum(["iso", "local"]),
  dashboard: z.enum(["overview", "today"]),
  weekStart: z.union([z.literal(0), z.literal(1)]),
});
export const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("activity"),
    activity: activitySchema,
    rule: ruleSchema.optional(),
  }),
  z.object({ type: z.literal("rule"), rule: ruleSchema }),
  z.object({ type: z.literal("entry"), entry: entrySchema }),
  z.object({ type: z.literal("program"), value: programSchema }),
  z.object({ type: z.literal("phase"), value: phaseSchema }),
  z.object({ type: z.literal("category"), value: categorySchema }),
  z.object({ type: z.literal("goal"), value: goalSchema }),
  z.object({ type: z.literal("goalProgress"), value: goalProgressSchema }),
  z.object({ type: z.literal("project"), value: projectSchema }),
  z.object({ type: z.literal("item"), value: itemSchema }),
  z.object({ type: z.literal("work"), value: workSchema }),
  z.object({ type: z.literal("review"), value: reviewSchema }),
  z.object({ type: z.literal("preferences"), value: preferencesSchema }),
  z.object({
    type: z.literal("template"),
    value: z.object({ id, name, activity: activitySchema, rule: ruleSchema }),
  }),
]);
export type GrowthAction = z.infer<typeof actionSchema>;
