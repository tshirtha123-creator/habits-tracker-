"use client";
import { useState } from "react";
import { ArrowRight, Check, Download } from "lucide-react";
import { useTracker } from "../provider";
import { HABITS } from "@/config/habits";
import { addDays, formatDate, today } from "@/lib/dates";
import { Panel } from "../primitives";
import { Button } from "../ui/button";
import type { Settings } from "@/lib/types";

export function SettingsView() {
  const { state, save } = useTracker();
  const [settings, setSettings] = useState<Settings>(state.settings),
    [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setSaved(
          await save({ type: "settings", settings }, (s) => ({
            ...s,
            settings,
          })),
        );
        setBusy(false);
      }}
      onChange={() => setSaved(false)}
    >
      <div className="content-grid">
        <div className="stack">
          <Panel title="Your challenge" kicker="THE BASICS">
            <label>
              Challenge start date
              <input
                type="date"
                value={settings.startDate}
                disabled={
                  state.logs.length > 0 ||
                  state.sessions.length > 0 ||
                  state.reviews.length > 0 ||
                  state.videos.some((v) => v.completedDate) ||
                  state.milestones.some((m) => m.completed)
                }
                onChange={(e) =>
                  setSettings({ ...settings, startDate: e.target.value })
                }
                required
              />
            </label>
            <p className="panel-note">
              60 days · Ends{" "}
              {settings.startDate
                ? formatDate(addDays(settings.startDate, 59))
                : "—"}
              . The start date locks after your first recorded activity.
            </p>
            <label>
              Week begins
              <select
                value={settings.weekStart}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    weekStart: Number(e.target.value) as 0 | 1,
                  })
                }
              >
                <option value={1}>Monday</option>
                <option value={0}>Sunday</option>
              </select>
            </label>
            <label>
              Appearance
              <select
                value={settings.theme}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    theme: e.target.value as "dark" | "light",
                  })
                }
              >
                <option value="dark">Midnight · Dark</option>
                <option value="light">Daylight · Light</option>
              </select>
            </label>
          </Panel>
          <Panel title="Your targets" kicker="CONSISTENT, NEVER ESCALATING">
            <p className="panel-note">
              Changes apply to days you have not logged yet. Logged days retain
              their original rules. EPS and Salat requirements stay fixed.
            </p>
            <div className="target-settings">
              <div>
                <strong>Habit</strong>
                <strong>Minimum</strong>
                <strong>Target</strong>
                <strong>Maximum</strong>
              </div>
              {HABITS.filter(
                (h) =>
                  ![
                    "prayer",
                    "eps",
                    "selfControl",
                    "wake",
                    "web",
                    "accounting",
                  ].includes(h.id),
              ).map((h) => {
                const r = settings.targets[h.id] ?? h;
                return (
                  <div key={h.id}>
                    <span>
                      {h.name}
                      <small>{h.unit}</small>
                    </span>
                    {(["minimum", "target", "maximum"] as const).map((key) => (
                      <input
                        key={key}
                        type="number"
                        aria-label={`${h.name} ${key}`}
                        min={key === "minimum" ? 0 : r.minimum}
                        max={1000000}
                        step={h.id === "sleep" ? 0.5 : 1}
                        value={r[key] ?? ""}
                        placeholder="∞"
                        required={key !== "maximum"}
                        onChange={(e) => {
                          const value =
                            e.target.value === "" && key === "maximum"
                              ? null
                              : Number(e.target.value);
                          setSettings({
                            ...settings,
                            targets: {
                              ...settings.targets,
                              [h.id]: {
                                minimum: r.minimum,
                                target: r.target,
                                maximum: r.maximum,
                                [key]: value,
                              },
                            },
                          });
                        }}
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="A space that stays personal">
            <label className="toggle-row">
              <div>
                <strong>Discreet habit labels</strong>
                <span>Keep the self-control description private.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.privateLabels}
                onChange={(e) =>
                  setSettings({ ...settings, privateLabels: e.target.checked })
                }
              />
            </label>
            <label className="toggle-row">
              <div>
                <strong>Daily in-app reminder</strong>
                <span>A gentle foundation reminder when you open the app.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.reminders}
                onChange={(e) =>
                  setSettings({ ...settings, reminders: e.target.checked })
                }
              />
            </label>
            <p className="panel-note">
              Challenge dates use Africa/Casablanca so each day opens at your
              local midnight in Morocco.
            </p>
          </Panel>
          <Panel title="Your data, in your hands">
            <p className="panel-note">
              Progress is saved securely in your Neon PostgreSQL database.
              Export a complete JSON copy anytime.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([JSON.stringify(state, null, 2)], {
                    type: "application/json",
                  }),
                );
                const link = document.createElement("a");
                link.href = url;
                link.download = `sixty-${today()}.json`;
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download size={15} />
              Export all data
            </Button>
          </Panel>
          <Button disabled={busy} type="submit">
            {busy ? "Saving…" : saved ? "Settings saved" : "Save preferences"}
            {saved ? <Check size={16} /> : <ArrowRight size={16} />}
          </Button>
        </div>
      </div>
    </form>
  );
}
