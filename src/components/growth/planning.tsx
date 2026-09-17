"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGrowth } from "./provider";
import { useTracker } from "../provider";
import { Panel, Progress } from "../primitives";
import { Button } from "../ui/button";
import {
  Editor,
  Fields,
  readFields,
  str,
  num,
  nullable,
  type FieldSpec,
} from "./forms";
import { RuleEditor } from "./activities";
import { calculateGoalPace, programStatus } from "@/lib/growth/runtime";
import type {
  Activity,
  Goal,
  Program,
  Project,
  ProjectItem,
} from "@/lib/growth/types";
const baseFields: FieldSpec[] = [
  { key: "name", label: "Name", required: true },
  { key: "description", label: "Description", type: "textarea" },
  { key: "startDate", label: "Start date", type: "date", required: true },
];
export function Programs() {
  const { data, now, save } = useGrowth();
  const [edit, setEdit] = useState<Program | true | null>(null),
    [open, setOpen] = useState<string | null>(null),
    [addPhase, setAddPhase] = useState(false),
    [rule, setRule] = useState<Activity | null>(null);
  const selected = data.programs.find((p) => p.id === open);
  const fields: FieldSpec[] = [
    ...baseFields,
    { key: "endDate", label: "End date (optional)", type: "date" },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: ["draft", "upcoming", "active", "completed", "archived"].map(
        (value) => ({ value, label: value }),
      ),
    },
    { key: "icon", label: "Icon" },
    { key: "color", label: "Color", type: "color" },
  ];
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <div>
          <span className="eyebrow">PLAN</span>
          <h2>Programs</h2>
          <p className="small-muted">
            A period of focus. As many chapters as you need.
          </p>
        </div>
        <Button onClick={() => setEdit(true)}>+ New program</Button>
      </div>
      {edit && (
        <Editor
          title={edit === true ? "New program" : "Edit program"}
          onClose={() => setEdit(null)}
          onSubmit={(f) =>
            save({
              type: "program",
              value: {
                id: edit === true ? crypto.randomUUID() : edit.id,
                ...readFields(f, fields),
                endDate: nullable(f, "endDate"),
                completedOn: edit === true ? null : edit.completedOn,
                legacy: false,
              },
            })
          }
        >
          <Fields
            fields={fields}
            values={
              edit === true
                ? {
                    startDate: now,
                    status: "active",
                    color: "#35d3a0",
                    icon: "◈",
                  }
                : edit
            }
          />
          <p className="small-muted">
            Phases are optional. Add activities and their routines after saving.
          </p>
        </Editor>
      )}
      <div className="growth-cards">
        {data.programs.map((p) => (
          <Panel
            key={p.id}
            title={`${p.icon} ${p.name}`}
            kicker={p.legacy ? "PROGRAM #1" : programStatus(p, now)}
          >
            <p>{p.description}</p>
            <p className="small-muted">
              {p.startDate} → {p.endDate ?? "Open ended"}
            </p>
            <span className="badge">{programStatus(p, now)}</span>
            <div className="growth-actions">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setOpen(open === p.id ? null : p.id);
                  setRule(null);
                }}
              >
                Open program
              </Button>
              {!p.legacy && (
                <Button variant="ghost" size="sm" onClick={() => setEdit(p)}>
                  Edit / archive
                </Button>
              )}
              <Link className="text-link" href={`/analytics?program=${p.id}`}>
                Report →
              </Link>
              {p.legacy && (
                <Link className="text-link" href="/challenge">
                  Original dashboard →
                </Link>
              )}
            </div>
          </Panel>
        ))}
      </div>
      {selected && (
        <Panel title={selected.name} kicker="PROGRAM BUILDER">
          <h3>Activities & routines</h3>
          {data.activities
            .filter((a) =>
              data.rules.some(
                (r) => r.activityId === a.id && r.programId === selected.id,
              ),
            )
            .map((a) => (
              <div key={a.id} className="growth-list-row">
                <span>{a.name}</span>
                <span className="small-muted">
                  {data.rules
                    .filter(
                      (r) =>
                        r.activityId === a.id && r.programId === selected.id,
                    )
                    .map(
                      (r) =>
                        `${r.startDate}: ${r.minimum} / ${r.target} ${a.unit}`,
                    )
                    .join(" · ")}
                </span>
                {!selected.legacy && (
                  <Button size="sm" variant="ghost" onClick={() => setRule(a)}>
                    Future rule / remove
                  </Button>
                )}
              </div>
            ))}
          {!selected.legacy && (
            <label>
              Add an existing activity
              <select
                value=""
                onChange={(e) =>
                  setRule(
                    data.activities.find((a) => a.id === e.target.value) ??
                      null,
                  )
                }
              >
                <option value="">Choose activity…</option>
                {data.activities
                  .filter((a) => !a.archivedOn)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {rule && (
            <RuleEditor
              key={rule.id}
              activity={rule}
              programId={selected.id}
              onClose={() => setRule(null)}
            />
          )}
          <Link className="text-link" href="/manage">
            Create an activity →
          </Link>
          <h3 className="growth-subheading">Phases</h3>
          {data.phases
            .filter((p) => p.programId === selected.id)
            .map((p) => (
              <div className="growth-list-row" key={p.id}>
                <strong>{p.name}</strong>
                <span>
                  {p.startDate} → {p.endDate}
                </span>
              </div>
            ))}
          {!selected.legacy && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddPhase(true)}
            >
              + Add phase
            </Button>
          )}
          {addPhase && (
            <Editor
              title="New phase"
              onClose={() => setAddPhase(false)}
              onSubmit={(f) =>
                save({
                  type: "phase",
                  value: {
                    id: crypto.randomUUID(),
                    programId: selected.id,
                    name: str(f, "name"),
                    description: str(f, "description"),
                    startDate: str(f, "startDate"),
                    endDate: str(f, "endDate"),
                  },
                })
              }
            >
              <Fields
                fields={[
                  ...baseFields,
                  {
                    key: "endDate",
                    label: "End date",
                    type: "date",
                    required: true,
                  },
                ]}
                values={{
                  startDate: selected.startDate,
                  endDate: selected.endDate,
                }}
              />
              <p className="small-muted">
                Set each activity&apos;s activation and end dates to match its
                phase. Overlapping phases are rejected.
              </p>
            </Editor>
          )}
          <h3 className="growth-subheading">Goals & projects</h3>
          {data.goals
            .filter((g) => g.programId === selected.id)
            .map((g) => (
              <p key={g.id}>{g.name}</p>
            ))}
          {data.projects
            .filter((p) => p.programId === selected.id)
            .map((p) => (
              <p key={p.id}>{p.name}</p>
            ))}
          <div className="growth-actions">
            <Link className="text-link" href="/goals">
              Add a goal →
            </Link>
            <Link className="text-link" href="/projects">
              Add a project →
            </Link>
            <Link className="text-link" href="/reviews">
              Write program review →
            </Link>
          </div>
        </Panel>
      )}
    </div>
  );
}
function useAssociations(): FieldSpec[] {
  const { data } = useGrowth();
  return [
    {
      key: "categoryId",
      label: "Life area",
      type: "select",
      options: [
        { value: "", label: "None" },
        ...data.categories
          .filter((c) => !c.archived)
          .map((c) => ({ value: c.id, label: c.name })),
      ],
    },
    {
      key: "programId",
      label: "Program (optional)",
      type: "select",
      options: [
        { value: "", label: "Standalone" },
        ...data.programs
          .filter((p) => p.status !== "archived")
          .map((p) => ({ value: p.id, label: p.name })),
      ],
    },
  ];
}
export function Goals() {
  const { data, now, save } = useGrowth();
  const { date } = useTracker();
  const [edit, setEdit] = useState<Goal | true | null>(null),
    [progress, setProgress] = useState<Goal | null>(null);
  const fields: FieldSpec[] = [
    ...baseFields,
    ...useAssociations(),
    { key: "deadline", label: "Deadline", type: "date" },
    { key: "unit", label: "Unit", required: true },
    { key: "startingValue", label: "Starting value", type: "number", min: 0 },
    {
      key: "target",
      label: "Target value",
      type: "number",
      min: 1,
      required: true,
    },
    {
      key: "estimatedMinutes",
      label: "Estimated minutes per item",
      type: "number",
      min: 0,
    },
    {
      key: "desiredPace",
      label: "Desired units per day",
      type: "number",
      min: 0,
    },
    {
      key: "activityId",
      label: "Linked activity (optional)",
      type: "select",
      options: [
        { value: "", label: "Record goal progress manually" },
        ...data.activities.map((a) => ({ value: a.id, label: a.name })),
      ],
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: ["active", "completed", "archived"].map((value) => ({
        value,
        label: value,
      })),
    },
  ];
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <div>
          <span className="eyebrow">PLAN</span>
          <h2>Goals</h2>
          <p className="small-muted">
            A clear finish line, at a sustainable pace.
          </p>
        </div>
        <Button onClick={() => setEdit(true)}>+ New goal</Button>
      </div>
      {edit && (
        <Editor
          title={edit === true ? "New goal" : "Edit goal"}
          onClose={() => setEdit(null)}
          onSubmit={(f) =>
            save({
              type: "goal",
              value: {
                id: edit === true ? crypto.randomUUID() : edit.id,
                ...readFields(f, fields),
                deadline: nullable(f, "deadline"),
                categoryId: nullable(f, "categoryId"),
                programId: nullable(f, "programId"),
                activityId: nullable(f, "activityId"),
                legacy: false,
              },
            })
          }
        >
          <Fields
            fields={fields}
            values={
              edit === true
                ? {
                    startDate: now,
                    startingValue: 0,
                    target: 50,
                    estimatedMinutes: 0,
                    desiredPace: 1,
                    status: "active",
                  }
                : edit
            }
          />
        </Editor>
      )}
      {progress && (
        <Editor
          title={`Log progress · ${progress.name}`}
          onClose={() => setProgress(null)}
          onSubmit={(f) =>
            save({
              type: "goalProgress",
              value: {
                id: crypto.randomUUID(),
                goalId: progress.id,
                date: str(f, "date"),
                value: num(f, "value"),
                notes: str(f, "notes"),
              },
            })
          }
        >
          <Fields
            fields={[
              { key: "date", label: "Date", type: "date", required: true },
              {
                key: "value",
                label: `Add ${progress.unit} (negative for correction)`,
                type: "number",
                required: true,
              },
              { key: "notes", label: "Notes", type: "textarea" },
            ]}
            values={{ date, value: 1 }}
          />
        </Editor>
      )}
      <div className="growth-cards">
        {data.goals.map((g) => {
          const linked = data.activities.find((a) => a.id === g.activityId);
          const logged =
            (data.goalTotals[g.id] ?? 0) +
            (!g.legacy && linked?.legacyId
              ? data.entries
                  .filter(
                    (e) =>
                      e.id.startsWith("legacy-") &&
                      e.activityId === g.activityId &&
                      e.date >= g.startDate &&
                      e.date <= now,
                  )
                  .reduce((n, e) => n + e.value, 0)
              : 0);
          const pace = calculateGoalPace(g, g.startingValue + logged, now);
          return (
            <Panel
              key={g.id}
              title={g.name}
              kicker={pace.remaining === 0 ? "Completed" : g.status}
            >
              <Progress value={pace.percent} />
              <div className="growth-value">
                <strong>{pace.current}</strong>
                <span>
                  / {g.target} {g.unit}
                </span>
              </div>
              <p className="small-muted">
                {pace.remaining} remaining · {pace.pace.toFixed(2)} / day ·{" "}
                {pace.elapsed} days elapsed
              </p>
              <p className="small-muted">
                Deadline: {g.deadline ?? "Open"} · Projected:{" "}
                {pace.projected ?? "Log progress to estimate"}
                {g.estimatedMinutes > 0
                  ? ` · ${pace.remainingHours.toFixed(1)} hours remaining`
                  : ""}
              </p>
              <div className="growth-actions">
                {!g.activityId && g.status === "active" && (
                  <Button size="sm" onClick={() => setProgress(g)}>
                    + Log progress
                  </Button>
                )}
                {g.activityId && (
                  <Link className="text-link" href={g.legacy?"/eps":"/today"}>
                    Log linked activity →
                  </Link>
                )}
                {!g.legacy && <Button variant="ghost" size="sm" onClick={() => setEdit(g)}>
                  Edit / archive
                </Button>}
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
export function Projects() {
  const { data, now, save } = useGrowth();
  const router=useRouter();
  const { date } = useTracker();
  const [edit, setEdit] = useState<Project | true | null>(null),
    [selected, setSelected] = useState<string | null>(null),
    [mode, setMode] = useState<"item" | "work" | null>(null);
  const p = data.projects.find((p) => p.id === selected);
  const fields: FieldSpec[] = [
    ...baseFields,
    ...useAssociations(),
    { key: "deadline", label: "Deadline", type: "date" },
    {
      key: "manualProgress",
      label: "Manual progress % (blank = calculate from tasks)",
      type: "number",
      min: 0,
      max: 100,
    },
    { key: "notes", label: "Notes", type: "textarea" },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: ["active", "completed", "archived"].map((value) => ({
        value,
        label: value,
      })),
    },
  ];
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <div>
          <span className="eyebrow">PLAN</span>
          <h2>Projects</h2>
          <p className="small-muted">
            Turn focused sessions into something tangible.
          </p>
        </div>
        <Button onClick={() => setEdit(true)}>+ New project</Button>
      </div>
      {edit && (
        <Editor
          title={edit === true ? "New project" : "Edit project"}
          onClose={() => setEdit(null)}
          onSubmit={(f) =>
            save({
              type: "project",
              value: {
                id: edit === true ? crypto.randomUUID() : edit.id,
                ...readFields(f, fields),
                deadline: nullable(f, "deadline"),
                categoryId: nullable(f, "categoryId"),
                programId: nullable(f, "programId"),
                manualProgress: str(f, "manualProgress")
                  ? num(f, "manualProgress")
                  : null,
                legacy: false,
              },
            })
          }
        >
          <Fields
            fields={fields}
            values={edit === true ? { startDate: now, status: "active" } : edit}
          />
        </Editor>
      )}
      <div className="growth-cards">
        {data.projects.map((project) => {
          const items = data.projectItems.filter(
            (i) => i.projectId === project.id,
          );
          const progress =
            project.manualProgress ??
            (items.length
              ? (items.filter((i) => i.completed).length / items.length) * 100
              : 0);
          return (
            <Panel
              key={project.id}
              title={project.name}
              kicker={project.status}
            >
              <p>{project.description}</p>
              <Progress value={progress} />
              <p>
                {Math.round(progress)}% ·{" "}
                {items.filter((i) => i.completed).length}/{items.length}{" "}
                milestones & tasks
              </p>
              <div className="growth-actions">
                <Button
                  size="sm"
                  variant="outline"
                    onClick={() => project.legacy ? router.push("/product") : setSelected(project.id)}
                >
                  Open project
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={project.legacy}
                  onClick={() => setEdit(project)}
                >
                  Edit / archive
                </Button>
              </div>
            </Panel>
          );
        })}
      </div>
      {p && (
        <Panel title={p.name}>
          <p>{p.notes}</p>
          <h3>Milestones & tasks</h3>
          {data.projectItems
            .filter((i) => i.projectId === p.id)
            .map((i) => (
              <ItemToggle key={`${i.id}-${i.completed}`} item={i} />
            ))}
          <div className="growth-actions">
            <Button size="sm" onClick={() => setMode("item")}>
              + Milestone / task
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMode("work")}>
              + Work session
            </Button>
          </div>
          {mode && (
            <Editor
              title={
                mode === "item" ? "New milestone / task" : "Log work session"
              }
              onClose={() => setMode(null)}
              onSubmit={(f) =>
                save({
                  type: mode,
                  value:
                    mode === "item"
                      ? {
                          id: crypto.randomUUID(),
                          projectId: p.id,
                          parentId: nullable(f, "parentId"),
                          name: str(f, "name"),
                          kind: str(f, "kind"),
                          completed: false,
                        }
                      : {
                          id: crypto.randomUUID(),
                          projectId: p.id,
                          date: str(f, "date"),
                          minutes: num(f, "minutes"),
                          task: str(f, "task"),
                          notes: str(f, "notes"),
                        },
                })
              }
            >
              <Fields
                fields={
                  mode === "item"
                    ? [
                        { key: "name", label: "Name", required: true },
                        {
                          key: "kind",
                          label: "Type",
                          type: "select",
                          options: [
                            { value: "milestone", label: "Milestone" },
                            { value: "task", label: "Task" },
                          ],
                        },
                        {
                          key: "parentId",
                          label: "Under milestone (tasks only)",
                          type: "select",
                          options: [
                            { value: "", label: "None" },
                            ...data.projectItems
                              .filter(
                                (i) =>
                                  i.projectId === p.id &&
                                  i.kind === "milestone",
                              )
                              .map((i) => ({ value: i.id, label: i.name })),
                          ],
                        },
                      ]
                    : [
                        {
                          key: "date",
                          label: "Date",
                          type: "date",
                          required: true,
                        },
                        {
                          key: "minutes",
                          label: "Minutes",
                          type: "number",
                          min: 1,
                          max: 1440,
                          required: true,
                        },
                        { key: "task", label: "Task / work done" },
                        { key: "notes", label: "Notes", type: "textarea" },
                      ]
                }
                values={{ date, minutes: 30, kind: "milestone" }}
              />
            </Editor>
          )}
          <h3 className="growth-subheading">Recent work</h3>
          {data.workSessions
            .filter((w) => w.projectId === p.id)
            .map((w) => (
              <div key={w.id} className="growth-list-row">
                <strong>
                  {w.date} · {w.minutes}m
                </strong>
                <span>{w.task}</span>
                <small>{w.notes}</small>
              </div>
            ))}
        </Panel>
      )}
    </div>
  );
}
function ItemToggle({ item }: { item: ProjectItem }) {
  const { save, busy } = useGrowth();
  const [checked, setChecked] = useState(item.completed);
  return (
    <label className="growth-check">
      <input
        type="checkbox"
        checked={checked}
        disabled={busy}
        onChange={async (e) => {
          const completed = e.target.checked;
          setChecked(completed);
          if (!(await save({ type: "item", value: { ...item, completed } })))
            setChecked(item.completed);
        }}
      />
      <span>
        {item.kind === "milestone" ? "◆" : "↳"} {item.name}
      </span>
    </label>
  );
}
