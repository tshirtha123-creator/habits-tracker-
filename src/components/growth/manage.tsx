"use client";
import { useState } from "react";
import { useGrowth } from "./provider";
import { Panel } from "../primitives";
import { Button } from "../ui/button";
import { Fields, Editor, str, num } from "./forms";
import { ActivityEditor, newActivity, newRule } from "./activities";
import type { Category, Template, TrackingType } from "@/lib/growth/types";
export function LifeAreas() {
  const { data, save } = useGrowth();
  const [edit, setEdit] = useState<Category | true | null>(null);
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <h2>Life areas</h2>
        <Button onClick={() => setEdit(true)}>+ New life area</Button>
      </div>
      {edit && (
        <Editor
          title="Life area"
          onClose={() => setEdit(null)}
          onSubmit={(f) =>
            save({
              type: "category",
              value: {
                id: edit === true ? crypto.randomUUID() : edit.id,
                name: str(f, "name"),
                icon: str(f, "icon"),
                color: str(f, "color"),
                order: num(f, "order"),
                archived: f.has("archived"),
              },
            })
          }
        >
          <Fields
            fields={[
              { key: "name", label: "Name", required: true },
              { key: "icon", label: "Icon or emoji" },
              { key: "color", label: "Color", type: "color" },
              { key: "order", label: "Display order", type: "number", min: 0 },
              { key: "archived", label: "Archived", type: "checkbox" },
            ]}
            values={
              edit === true
                ? { icon: "◉", color: "#35d3a0", order: data.categories.length }
                : edit
            }
          />
        </Editor>
      )}
      <div className="growth-cards">
        {data.categories
          .toSorted((a, b) => a.order - b.order)
          .map((c) => (
            <Panel
              key={c.id}
              title={`${c.icon} ${c.name}`}
              kicker={c.archived ? "Archived" : "Life area"}
            >
              <p>
                {data.activities.filter((a) => a.categoryId === c.id).length}{" "}
                activities ·{" "}
                {data.goals.filter((g) => g.categoryId === c.id).length} goals
              </p>
              <Button variant="outline" size="sm" onClick={() => setEdit(c)}>
                Edit / reorder / archive
              </Button>
            </Panel>
          ))}
      </div>
      {!data.categories.length && (
        <Panel title="Choose the areas that matter to you">
          <p>
            Spiritual, Health, Fitness, Learning, Career, Business, Finance,
            Personal — or any name you choose.
          </p>
        </Panel>
      )}
    </div>
  );
}
const suggestions: [string, TrackingType, string, number, number][] = [
  ["Daily Boolean Habit", "boolean", "day", 1, 1],
  ["Daily Counter", "counter", "times", 100, 100],
  ["Daily Quantity", "quantity", "units", 1, 2],
  ["Daily Duration", "duration", "minutes", 60, 120],
  ["Weekly Frequency", "frequency", "sessions", 2, 3],
  ["Study Goal", "progress", "lessons", 1, 2],
  ["Course Completion", "progress", "modules", 1, 2],
  ["Reading Goal", "quantity", "pages", 10, 20],
  ["Fitness Sessions", "session", "sessions", 2, 3],
  ["Savings Goal", "currency", "MAD", 100, 200],
  ["Project", "project", "milestones", 1, 1],
  ["Custom Checklist", "checklist", "items", 3, 4],
];
export function Templates() {
  const { data, now } = useGrowth();
  const [selected, setSelected] = useState<Template | null>(null);
  const choose = (
    name: string,
    type: TrackingType,
    unit: string,
    min: number,
    target: number,
  ) => {
    const a = {
      ...newActivity(now),
      name: "",
      type,
      unit,
      checklist:
        type === "checklist"
          ? ["Make bed", "Shower", "Breakfast", "Plan day"]
          : [],
    };
    setSelected({
      id: crypto.randomUUID(),
      name,
      activity: a,
      rule: {
        ...newRule(a.id, now),
        minimum: min,
        target,
        frequency: ["session", "frequency"].includes(type) ? "weekly" : "daily",
        total: type === "progress" ? 50 : type === "currency" ? 20000 : null,
      },
    });
  };
  return (
    <div className="stack">
      <h2>Templates</h2>
      <p className="small-muted">
        Start with a format, then give it your own name and routine. Save any
        activity as a custom template from the library.
      </p>
      {selected && (
        <ActivityEditor
          key={selected.id}
          template={selected}
          onClose={() => setSelected(null)}
        />
      )}
      <div className="growth-cards">
        {suggestions.map(([name, type, unit, min, target]) => (
          <Panel title={name} kicker={type} key={name}>
            <p className="small-muted">
              {min} minimum · {target} target {unit}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => choose(name, type, unit, min, target)}
            >
              Use template
            </Button>
          </Panel>
        ))}
        {data.templates.map((t) => (
          <Panel title={t.name} kicker="YOUR TEMPLATE" key={t.id}>
            <Button variant="outline" size="sm" onClick={() => setSelected(t)}>
              Use template
            </Button>
          </Panel>
        ))}
      </div>
    </div>
  );
}
export function GrowthPreferences() {
  const { data, save } = useGrowth();
  const [editing, setEditing] = useState(false);
  return (
    <Panel title="Lifetime preferences">
      <p className="small-muted">
        Timezone: {data.preferences.timezone} · Week starts{" "}
        {data.preferences.weekStart ? "Monday" : "Sunday"}
      </p>
      <Button variant="outline" onClick={() => setEditing(true)}>
        Edit preferences
      </Button>
      {editing && (
        <Editor
          title="Lifetime preferences"
          onClose={() => setEditing(false)}
          onSubmit={(f) =>
            save({
              type: "preferences",
              value: {
                timezone: str(f, "timezone"),
                dateFormat: str(f, "dateFormat"),
                dashboard: str(f, "dashboard"),
                weekStart: num(f, "weekStart"),
              },
            })
          }
        >
          <Fields
            fields={[
              {
                key: "timezone",
                label: "Timezone",
                required: true,
                hint: "IANA timezone, e.g. Africa/Casablanca or Europe/Paris",
              },
              {
                key: "weekStart",
                label: "Week starts",
                type: "select",
                options: [
                  { value: "1", label: "Monday" },
                  { value: "0", label: "Sunday" },
                ],
              },
              {
                key: "dateFormat",
                label: "Date format",
                type: "select",
                options: [
                  { value: "local", label: "Readable date" },
                  { value: "iso", label: "YYYY-MM-DD" },
                ],
              },
              {
                key: "dashboard",
                label: "Default home",
                type: "select",
                options: [
                  { value: "overview", label: "Overview" },
                  { value: "today", label: "Today" },
                ],
              },
            ]}
            values={data.preferences}
          />
          <p className="small-muted">
            The original challenge keeps its original Casablanca calendar; these
            preferences apply to your lifetime routines.
          </p>
        </Editor>
      )}
    </Panel>
  );
}
