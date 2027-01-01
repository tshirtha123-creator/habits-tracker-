import { z } from "zod";
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (d) =>
      !Number.isNaN(Date.parse(d)) &&
      new Date(d).toISOString().slice(0, 10) === d,
    "Invalid date",
  );
const time = z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/);
export const dayPatch = z
  .object({
    prayers: z.array(z.boolean()).length(5).optional(),
    istighfar: z.number().int().min(0).max(1000000).optional(),
    spanish: z.boolean().optional(),
    english: z.boolean().optional(),
    dataScience: z.boolean().optional(),
    selfControl: z.boolean().nullable().optional(),
    bedtime: time.optional(),
    wakeTime: time.optional(),
    morningRoutineLogged: z.boolean().optional(),
    quran: z.number().int().min(0).max(10000).optional(),
    product: z.number().int().min(0).max(1440).optional(),
    note: z.string().max(10000).optional(),
  })
  .strict();
const rule = z
  .object({
    minimum: z.number().min(0).max(1000000),
    target: z.number().positive().max(1000000),
    maximum: z.number().min(0).max(1000000).nullable(),
  })
  .refine(
    (r) =>
      r.minimum <= r.target && (r.maximum === null || r.maximum >= r.target),
    "Minimum must be ≤ target ≤ maximum",
  );
export const settingsSchema = z.object({
  startDate: dateSchema,
  privateLabels: z.boolean(),
  theme: z.enum(["dark", "light"]),
  weekStart: z.union([z.literal(0), z.literal(1)]),
  reminders: z.boolean(),
  targets: z
    .partialRecord(
      z.enum([
        "prayer",
        "istighfar",
        "selfControl",
        "spanish",
        "english",
        "dataScience",
        "sleep",
        "eps",
        "quran",
        "wake",
        "product",
        "sport",
        "coursera",
        "web",
        "accounting",
      ]),
      rule,
    )
    .refine(
      (r) =>
        (!r.eps ||
          (r.eps.minimum === 1 && r.eps.target === 2 && r.eps.maximum === 2)) &&
        (!r.prayer ||
          (r.prayer.minimum === 5 &&
            r.prayer.target === 5 &&
            r.prayer.maximum === 5)),
      "Prayer requirements are fixed",
    ),
});
export const sessionSchema = z.object({
  id: z.uuid(),
  date: dateSchema,
  type: z.enum(["sport", "coursera", "web", "accounting"]),
  name: z.string().trim().min(1).max(200),
  module: z.string().max(200),
  task: z.string().max(500),
  minutes: z.number().int().min(1).max(1440),
  notes: z.string().max(10000),
});
