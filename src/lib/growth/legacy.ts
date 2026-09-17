import { HABITS, PRAYERS } from "../../config/habits";
import { PHASES } from "../../config/challenge";
import { addDays, sleepHours } from "../dates";
import type { AppState } from "../types";
import type {
  Activity,
  ActivityRule,
  Entry,
  GrowthState,
  TrackingType,
} from "./types";
import { LEGACY_PROGRAM_ID } from "./types";
export const stableId = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
// This is the only translation boundary for the original fixed schema.
const formats: TrackingType[] = [
  "checklist",
  "counter",
  "boolean",
  "duration",
  "progress",
  "quantity",
  "time",
  "duration",
  "session",
  "session",
  "duration",
  "duration",
];
export function legacyDefinitions(state: AppState) {
  const start = state.settings.startDate,
    end = addDays(start, 59);
  const activities: Activity[] = HABITS.map((h, i) => ({
    id: stableId(100 + i),
    name: h.name,
    description: h.subtitle,
    categoryId: null,
    icon: "◉",
    color: h.color,
    type: formats[i],
    unit: h.id === "sleep" ? "minutes" : h.unit,
    checklist: h.id === "prayer" ? PRAYERS : [],
    increments: h.id === "istighfar" ? [10, 33, 100, 500] : [15, 30, 60],
    archivedOn: null,
    completedOn: null,
    archiveAfterCompletion: false,
    legacyId: h.id,
    createdOn: start,
  }));
  const rules: ActivityRule[] = HABITS.map((h, i) => {
    const r = state.settings.targets[h.id] ?? h;
    const factor = h.id === "sleep" ? 60 : 1;
    return {
      id: stableId(200 + i),
      activityId: activities[i].id,
      programId: LEGACY_PROGRAM_ID,
      validFrom: start,
      startDate: addDays(start, h.start - 1),
      endDate: end,
      minimum: r.minimum * factor,
      target: r.target * factor,
      maximum: r.maximum === null ? null : r.maximum * factor,
      required: h.requiredAfterActivation,
      earlyAccess: h.allowEarlyAccess,
      frequency: h.frequency === "optional" ? "daily" : h.frequency,
      weekdays: [],
      dates: [],
      timeStart: "08:00",
      timeEnd: "09:00",
      priority: 10,
      total: h.id === "eps" ? 70 : null,
      estimatedMinutes: h.id === "eps" ? 120 : 0,
      enabled: true,
    };
  });
  return {
    activities,
    rules,
    program: {
      id: LEGACY_PROGRAM_ID,
      name: "60-Day Personal Transformation",
      description:
        "Your original foundation. September 13 – November 11, 2026.",
      startDate: start,
      endDate: end,
      status: "active" as const,
      color: "#35d3a0",
      icon: "◈",
      completedOn: null,
      legacy: true,
    },
    phases: PHASES.map((p) => ({
      id: stableId(300 + p.id),
      programId: LEGACY_PROGRAM_ID,
      name: p.name,
      description: p.description,
      startDate: addDays(start, p.start - 1),
      endDate: addDays(start, p.end - 1),
    })),
  };
}
export function withLegacy(s: GrowthState, old: AppState): GrowthState {
  const definitions = legacyDefinitions(old),
    entries: Entry[] = [];
  const rule = (i: number, date: string) => {
    const base = definitions.rules[i],
      h = HABITS[i],
      snap = old.logs.find((l) => l.date === date)?.rules[h.id];
    if (!snap) return base;
    const f = h.id === "sleep" ? 60 : 1;
    return {
      ...base,
      minimum: snap.minimum * f,
      target: snap.target * f,
      maximum: snap.maximum === null ? null : snap.maximum * f,
    };
  };
  const add = (
    i: number,
    date: string,
    value: number,
    extra: Partial<Entry> = {},
  ) => {
    const r = rule(i, date);
    entries.push({
      id: `legacy-${i}-${date}-${entries.length}`,
      activityId: definitions.activities[i].id,
      date,
      ruleId: r.id,
      rule: r,
      value,
      minutes: 0,
      time: "",
      checked: [],
      notes: "",
      subtype: "",
      ...extra,
    });
  };
  for (const l of old.logs) {
    const d = l.data;
    add(0, l.date, d.prayers.filter(Boolean).length, {
      checked: PRAYERS.filter((_, i) => d.prayers[i]),
      notes: l.data.note,
    });
    add(1, l.date, d.istighfar);
    if (d.selfControl !== null) add(2, l.date, Number(d.selfControl));
    if (d.bedtime && d.wakeTime)
      add(3, l.date, sleepHours(d.bedtime, d.wakeTime) * 60, {
        minutes: sleepHours(d.bedtime, d.wakeTime) * 60,
      });
    add(5, l.date, d.quran);
    if (
      d.wakeTime &&
      (d.morningRoutineLogged || l.date >= definitions.rules[6].startDate)
    )
      add(6, l.date, 1, { time: d.wakeTime });
    add(7, l.date, d.product, { minutes: d.product });
  }
  for (const v of old.videos)
    if (v.completedDate)
      add(4, v.completedDate, 1, {
        minutes: 120,
        notes: v.notes,
        subtype: v.category,
      });
  for (const x of old.sessions) {
    const i = HABITS.findIndex((h) => h.id === x.type);
    add(i, x.date, 1, {
      id: x.id,
      minutes: x.minutes,
      subtype: x.name,
      notes: x.notes,
    });
  }
  const goalId=stableId(500),projectId=stableId(501);
  const completed=old.videos.filter(v=>v.completedDate&&(!s.to||v.completedDate<=s.to)).length;
  return { ...s, entries: [...s.entries, ...entries],
    goals:[...s.goals,{id:goalId,name:s.activities.find(a=>a.legacyId==='eps')?.name??'EPS preparation',description:'Original lesson library: 60 EPS and 10 Science Education videos.',categoryId:null,activityId:definitions.activities[4].id,programId:LEGACY_PROGRAM_ID,startDate:old.settings.startDate,deadline:definitions.program.endDate,unit:'videos',startingValue:0,target:70,estimatedMinutes:120,desiredPace:2,status:completed===70?'completed':'active',legacy:true}],
    goalTotals:{...s.goalTotals,[goalId]:completed},
    projects:[...s.projects,{id:projectId,name:s.activities.find(a=>a.legacyId==='product')?.name??'Digital product',description:'Original project and milestones, preserved in place.',categoryId:null,programId:LEGACY_PROGRAM_ID,startDate:old.settings.startDate,deadline:definitions.program.endDate,status:old.milestones.every(m=>m.completed)?'completed':'active',manualProgress:null,notes:'',legacy:true}],
    projectItems:[...s.projectItems,...old.milestones.map(m=>({id:stableId(600+m.id),projectId,parentId:null,name:m.name,kind:'milestone' as const,completed:m.completed}))]
  };
}
