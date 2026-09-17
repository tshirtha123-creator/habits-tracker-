"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, Archive, Copy, Pencil, RotateCcw } from "lucide-react";
import { useGrowth } from "./provider";
import { useTracker } from "../provider";
import { Button } from "../ui/button";
import { Panel } from "../primitives";
import { Fields, Editor, str, num, nullable, type FieldSpec } from "./forms";
import {
  TRACKING_TYPES,
  type Activity,
  type ActivityRule,
  type Template,
} from "@/lib/growth/types";
import { getEffectiveRule, evaluateActivity } from "@/lib/growth/runtime";
import { addDays } from "@/lib/dates";
export function newActivity(date: string): Activity {
  return {
    id: crypto.randomUUID(),
    name: "",
    description: "",
    categoryId: null,
    icon: "◉",
    color: "#35d3a0",
    type: "quantity",
    unit: "",
    checklist: [],
    increments: [10, 30, 60],
    archivedOn: null,
    completedOn: null,
    archiveAfterCompletion: false,
    createdOn: date,
  };
}
export function newRule(activityId: string, date: string): ActivityRule {
  return {
    id: crypto.randomUUID(),
    activityId,
    programId: null,
    validFrom: date,
    startDate: date,
    endDate: null,
    minimum: 1,
    target: 2,
    maximum: null,
    required: true,
    earlyAccess: false,
    frequency: "daily",
    weekdays: [],
    dates: [],
    timeStart: "08:00",
    timeEnd: "09:00",
    priority: 10,
    total: null,
    estimatedMinutes: 0,
    enabled: true,
  };
}
export function ActivityEditor({
  activity,
  template,
  onClose,
}: {
  activity?: Activity;
  template?: Template;
  onClose: () => void;
}) {
  const { data, now, save } = useGrowth();
  const [initial] = useState(
    () =>
      activity ?? {
        ...newActivity(now),
        ...template?.activity,
        id: crypto.randomUUID(),
        legacyId: undefined,
        createdOn: now,
        archivedOn: null,
        completedOn: null,
      },
  );
  const [type, setType] = useState(initial.type);
  const r = template?.rule ?? newRule(initial.id, now);
  const fields: FieldSpec[] = [
    { key: "name", label: "What do you want to track?", required: true },
    { key: "description", label: "Description", type: "textarea" },
    {
      key: "categoryId",
      label: "Life area",
      type: "select",
      options: [
        { value: "", label: "No category" },
        ...data.categories
          .filter((c) => !c.archived)
          .map((c) => ({ value: c.id, label: c.name })),
      ],
    },
    { key: "icon", label: "Icon or emoji" },
    { key: "color", label: "Color", type: "color" },
    {
      key: "unit",
      label:
        type === "duration"
          ? "Unit (duration is stored in minutes)"
          : "Custom unit",
      hint: "pages, lessons, km, liters, MAD…",
    },
    {
      key: "increments",
      label: "Quick add buttons",
      hint: "Comma-separated amounts, e.g. 10, 33, 100, 500",
    },
    {
      key: "checklist",
      label: "Checklist items",
      type: "textarea",
      hint: "One item per line",
      disabled: Boolean(activity),
    },
    {
      key: "archiveAfterCompletion",
      label: "Archive when completed",
      type: "checkbox",
    },
  ];
  return (
    <Editor
      title={activity ? "Edit activity" : "New activity"}
      onClose={onClose}
      onSubmit={async (f) => {
        const a = {
          ...initial,
          name: str(f, "name"),
          description: str(f, "description"),
          categoryId: nullable(f, "categoryId"),
          icon: str(f, "icon"),
          color: str(f, "color"),
          unit: type === "duration" ? "minutes" : str(f, "unit"),
          type,
          increments: str(f, "increments")
            .split(",")
            .filter((x) => x.trim())
            .map(Number),
          checklist: activity
            ? initial.checklist
            : str(f, "checklist")
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
          archiveAfterCompletion: f.has("archiveAfterCompletion"),
        };
        return save({
          type: "activity",
          activity: a,
          ...(!activity
            ? {
                rule: readRule(
                  f,
                  { ...r, id: crypto.randomUUID(), activityId: a.id },
                  now,
                ),
              }
            : {}),
        });
      }}
    >
      <Fields
        fields={fields}
        values={{
          ...initial,
          increments: initial.increments.join(", "),
          checklist: initial.checklist.join("\n"),
        }}
      />
      <label>
        How should it be tracked?
        <select
          value={type}
          onChange={(e) => setType(e.target.value as Activity["type"])}
          disabled={Boolean(activity)}
        >
          {TRACKING_TYPES.map((t) => (
            <option key={t} value={t}>
              {t === "progress" ? "Progress goal" : t}
            </option>
          ))}
        </select>
      </label>
      {!activity && (
        <RuleFields rule={{ ...r, validFrom: now, startDate: now }} />
      )}
    </Editor>
  );
}
function readRule(
  f: FormData,
  r: ActivityRule,
  fallback: string,
): ActivityRule {
  return {
    ...r,
    programId: nullable(f, "programId"),
    validFrom: str(f, "validFrom") || fallback,
    startDate: str(f, "startDate"),
    endDate: nullable(f, "endDate"),
    minimum: num(f, "minimum"),
    target: num(f, "target"),
    maximum: str(f, "maximum") ? num(f, "maximum") : null,
    frequency: str(f, "frequency") as ActivityRule["frequency"],
    required: f.has("required"),
    earlyAccess: f.has("earlyAccess"),
    weekdays: str(f, "weekdays")
      .split(",")
      .filter((x) => x.trim())
      .map(Number),
    dates: str(f, "dates")
      .split(/[\s,]+/)
      .filter(Boolean),
    timeStart: str(f, "timeStart"),
    timeEnd: str(f, "timeEnd"),
    priority: num(f, "priority"),
    total: str(f, "total") ? num(f, "total") : null,
    estimatedMinutes: num(f, "estimatedMinutes"),
    enabled: f.has("enabled"),
  };
}
export function RuleFields({ rule }: { rule: ActivityRule }) {
  const { data } = useGrowth();
  const fields: FieldSpec[] = [
    {
      key: "frequency",
      label: "How often?",
      type: "select",
      options: [
        ["daily", "Daily"],
        ["weekly", "X times per week / weekly total"],
        ["weekdays", "Specific weekdays"],
        ["monthly", "Monthly"],
        ["once", "One-time"],
        ["custom", "Custom dates"],
        ["manual", "No schedule / manual"],
      ].map(([value, label]) => ({ value, label })),
    },
    {
      key: "minimum",
      label: "Minimum",
      type: "number",
      min: 0,
      required: true,
    },
    {
      key: "target",
      label: "Target",
      type: "number",
      min: 0.01,
      required: true,
    },
    {
      key: "maximum",
      label: "Maximum (blank = unlimited)",
      type: "number",
      min: 0,
    },
    {
      key: "startDate",
      label: "Activation date",
      type: "date",
      required: true,
    },
    { key: "endDate", label: "End date (optional)", type: "date" },
    { key: "required", label: "Required for core progress", type: "checkbox" },
    {
      key: "earlyAccess",
      label: "Allow bonus logging before activation",
      type: "checkbox",
    },
    {
      key: "enabled",
      label: "Activity scheduled (uncheck to remove future obligation)",
      type: "checkbox",
    },
    {
      key: "programId",
      label: "Program",
      type: "select",
      options: [
        { value: "", label: "Standalone / permanent" },
        ...data.programs
          .filter((p) => !p.legacy && p.status !== "archived")
          .map((p) => ({ value: p.id, label: p.name })),
      ],
    },
  ];
  return (
    <>
      <h3 className="growth-subheading">Your routine</h3>
      <p className="small-muted">
        For duration, enter minutes: 60 = 1 hour, 120 = 2 hours. Weekly quotas
        stay separate from daily scores.
      </p>
      <Fields fields={fields} values={rule} />
      <details className="growth-advanced">
        <summary>Advanced schedule and goal settings</summary>
        <Fields
          fields={[
            {
              key: "validFrom",
              label: "Rule effective from",
              type: "date",
              required: true,
            },
            {
              key: "priority",
              label: "Rule priority (higher wins)",
              type: "number",
              min: 0,
              max: 1000,
            },
            {
              key: "weekdays",
              label: "Weekdays",
              hint: "0 = Sunday, 1 = Monday … 6 = Saturday. Example: 1, 3, 5",
            },
            {
              key: "dates",
              label: "Custom dates",
              hint: "YYYY-MM-DD, separated by commas",
            },
            { key: "timeStart", label: "Acceptable time from", type: "time" },
            { key: "timeEnd", label: "Acceptable time until", type: "time" },
            {
              key: "total",
              label: "Finish after total units (optional)",
              type: "number",
              min: 1,
            },
            {
              key: "estimatedMinutes",
              label: "Estimated minutes per unit",
              type: "number",
              min: 0,
            },
          ]}
          values={{
            ...rule,
            weekdays: rule.weekdays.join(", "),
            dates: rule.dates.join(", "),
          }}
        />
      </details>
    </>
  );
}
export function RuleEditor({
  activity,
  onClose,
  programId,
}: {
  activity: Activity;
  onClose: () => void;
  programId?: string;
}) {
  const { data, now, save } = useGrowth();
  const current = getEffectiveRule(data.rules, activity.id, now);
  const start = activity.legacyId
    ? addDays(data.programs.find((p) => p.legacy)!.endDate!, 1)
    : addDays(now, 1);
  const [r] = useState(() => ({
    ...(current ?? newRule(activity.id, start)),
    id: crypto.randomUUID(),
    validFrom: start,
    startDate: start,
    endDate: null,
    programId: programId ?? null,
  }));
  return (
    <Editor
      title={`Future routine · ${activity.name}`}
      onClose={onClose}
      onSubmit={(f) => save({ type: "rule", rule: readRule(f, r, start) })}
    >
      <p className="small-muted">
        Saved history keeps its original targets. The new routine starts on its
        effective date. Use priority to choose the primary rule when programs
        overlap.
      </p>
      <RuleFields rule={r} />
    </Editor>
  );
}
export function ActivityLibrary() {
  const { data, save, now } = useGrowth();
  const { date } = useTracker();
  const [edit, setEdit] = useState<Activity | true | null>(null),
    [rule, setRule] = useState<Activity | null>(null),
    [search, setSearch] = useState(""),
    [archived, setArchived] = useState(false),
    [template, setTemplate] = useState<Template | undefined>();
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <div>
          <span className="eyebrow">MANAGE</span>
          <h2>Activity library</h2>
          <p className="small-muted">
            Your activities. Your names. A routine that can grow with you.
          </p>
        </div>
        <Button
          onClick={() => {
            setTemplate(undefined);
            setEdit(true);
          }}
        >
          <Plus size={16} /> New activity
        </Button>
      </div>
      {edit && (
        <ActivityEditor
          key={typeof edit === "object" ? edit.id : "new"}
          activity={edit === true ? undefined : edit}
          template={template}
          onClose={() => setEdit(null)}
        />
      )}{" "}
      {rule && <RuleEditor activity={rule} onClose={() => setRule(null)} />}
      <div className="growth-toolbar">
        <input
          aria-label="Search activities"
          placeholder="Find an activity…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="growth-check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
          />
          Include archived
        </label>
        <Link className="text-link" href="/templates">
          Create from template →
        </Link>
      </div>
      <div className="growth-cards">
        {data.activities
          .filter(
            (a) =>
              (archived || !a.archivedOn) &&
              a.name.toLowerCase().includes(search.toLowerCase()),
          )
          .map((a) => {
            const ev = evaluateActivity(data, a, date);
            return (
              <Panel
                key={a.id}
                title={`${a.icon} ${a.name}`}
                kicker={`${data.categories.find((c) => c.id === a.categoryId)?.name ?? "Personal"} · ${a.type}`}
              >
                <span className="badge" style={{ color: a.color }}>
                  {ev.displayLabel}
                </span>
                <p>{a.description}</p>
                <p className="small-muted">
                  {ev.rule
                    ? `${ev.rule.minimum} minimum · ${ev.rule.target} target ${a.unit} · ${ev.rule.frequency}`
                    : "No active rule"}
                </p>
                <p className="small-muted">
                  {data.programs
                    .filter((p) =>
                      data.rules.some(
                        (r) => r.activityId === a.id && r.programId === p.id,
                      ),
                    )
                    .map((p) => p.name)
                    .join(" · ") || "Standalone"}
                </p>
                <p className="small-muted">
                  Last in this view:{" "}
                  {data.entries
                    .filter((e) => e.activityId === a.id && e.value > 0)
                    .map((e) => e.date)
                    .sort()
                    .at(-1) ?? "No entry"}
                </p>
                <div className="growth-actions">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEdit(a)}
                  >
                    <Pencil size={13} />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRule(a)}
                  >
                    Set future routine
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setTemplate({
                        id: "",
                        name: a.name,
                        activity: { ...a, name: a.name + " copy" },
                        rule: ev.rule ?? newRule(a.id, now),
                      });
                      setEdit(true);
                    }}
                  >
                    <Copy size={13} />
                    Duplicate
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void save({
                        type: "activity",
                        activity: {
                          ...a,
                          archivedOn: a.archivedOn ? null : now,
                        },
                      })
                    }
                  >
                    {a.archivedOn ? (
                      <RotateCcw size={13} />
                    ) : (
                      <Archive size={13} />
                    )}{" "}
                    {a.archivedOn ? "Restore" : "Archive"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void save({
                        type: "template",
                        value: {
                          id: crypto.randomUUID(),
                          name: a.name,
                          activity: a,
                          rule: ev.rule ?? newRule(a.id, now),
                        },
                      })
                    }
                  >
                    Save as template
                  </Button>
                  <Link
                    className="text-link"
                    href={`/history?activity=${a.id}`}
                  >
                    History →
                  </Link>
                </div>
              </Panel>
            );
          })}
      </div>
    </div>
  );
}
