"use client";
import { useState } from "react";
import Link from "next/link";
import { useGrowth } from "./provider";
import { useTracker } from "../provider";
import { Panel, Progress, Stat } from "../primitives";
import { Button } from "../ui/button";
import { HabitRow } from "../habits";
import { HABITS } from "@/config/habits";
import {
  calculateScores,
  evaluateActivity,
  programStatus,
} from "@/lib/growth/runtime";
import {
  LEGACY_PROGRAM_ID,
  type Activity,
  type Entry,
} from "@/lib/growth/types";
import { Fields, str } from "./forms";
export function EntryForm({
  activity,
  entry,
}: {
  activity: Activity;
  entry?: Entry;
}) {
  const { save, now, busy } = useGrowth();
  const { date } = useTracker();
  const [value, setValue] = useState(entry?.value ?? 0),
    [minutes, setMinutes] = useState(entry?.minutes ?? 0);
  const session = ["session", "frequency"].includes(activity.type),
    duration = activity.type === "duration",
    checklist = activity.type === "checklist",
    time = activity.type === "time",
    bool = activity.type === "boolean";
  return (
    <form
      className="growth-entry"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const ok = await save({
          type: "entry",
          entry: {
            id: entry?.id ?? crypto.randomUUID(),
            activityId: activity.id,
            date,
            value: bool ? Number(f.has("completed")) : value,
            minutes,
            time: str(f, "time"),
            checked: f.getAll("checked").map(String),
            notes: str(f, "notes"),
            subtype: str(f, "subtype"),
          },
        });
        if (ok && session) {
          setMinutes(0);
          form.reset();
        }
      }}
    >
      <fieldset disabled={date > now || busy}>
        {bool ? (
          <label className="growth-check">
            <input
              type="checkbox"
              name="completed"
              defaultChecked={Boolean(entry?.value)}
            />
            Completed
          </label>
        ) : checklist ? (
          <div className="growth-checklist">
            {activity.checklist.map((item) => (
              <label key={item}>
                <input
                  type="checkbox"
                  name="checked"
                  value={item}
                  defaultChecked={entry?.checked.includes(item)}
                />
                {item}
              </label>
            ))}
          </div>
        ) : time ? (
          <label>
            Time
            <input
              type="time"
              name="time"
              required
              defaultValue={entry?.time}
            />
          </label>
        ) : (
          <label>
            {duration || session ? "Minutes" : activity.unit || "Amount"}
            <input
              type="number"
              min="0"
              max={duration || session ? 1440 : 1e12}
              step="any"
              value={duration || session ? minutes : value}
              onChange={(e) =>
                (duration || session ? setMinutes : setValue)(
                  Number(e.target.value),
                )
              }
            />
          </label>
        )}
        {!bool && !checklist && !time && (
          <div className="growth-actions">
            {activity.increments.map((increment) => (
              <Button
                key={increment}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  (duration || session ? setMinutes : setValue)((v) =>
                    Math.min(duration || session ? 1440 : 1e12, v + increment),
                  )
                }
              >
                +{increment}
                {duration || session ? "m" : ""}
              </Button>
            ))}
          </div>
        )}
        {session && (
          <Fields
            fields={[{ key: "subtype", label: "Session type / activity" }]}
            values={entry ?? {}}
          />
        )}
        <details>
          <summary>Notes</summary>
          <textarea
            name="notes"
            aria-label={`${activity.name} notes`}
            defaultValue={entry?.notes}
            maxLength={10000}
          />
        </details>
        <Button type="submit" size="sm">
          {session ? "Log session" : "Save progress"}
        </Button>
      </fieldset>
    </form>
  );
}
function ActivityCard({ activity }: { activity: Activity }) {
  const { data, now } = useGrowth();
  const { date } = useTracker();
  const e = evaluateActivity(data, activity, date, now),
    entries = data.entries.filter(
      (x) => x.activityId === activity.id && x.date === date,
    ),
    legacy = activity.legacyId && e.rule?.programId === LEGACY_PROGRAM_ID;
  const habit = legacy ? HABITS.find((h) => h.id === activity.legacyId) : null;
  if (habit)
    return (
      <Panel className="growth-legacy">
        <div className="growth-toolbar">
          <span className="eyebrow">{e.displayLabel}</span>
          <span className="small-muted">{e.status}</span>
        </div>
        <HabitRow habit={{ ...habit, name: activity.name }} compact={false} />
      </Panel>
    );
  const cumulative =
    (data.totals[activity.id] ?? 0) +
    data.entries
      .filter((x) => x.activityId === activity.id && x.date <= date)
      .reduce((n, x) => n + x.value, 0);
  return (
    <Panel
      title={`${activity.icon} ${activity.name}`}
      kicker={e.displayLabel}
      action={<span className="small-muted">{e.status}</span>}
    >
      <div className="growth-value">
        <strong>{Number(e.value.toFixed(2))}</strong>
        <span>
          / {e.rule?.target} {activity.unit}
          {e.rule?.frequency === "weekly"
            ? " this week"
            : e.rule?.frequency === "monthly"
              ? " this month"
              : ""}
        </span>
      </div>
      <Progress
        value={e.rule ? (e.value / e.rule.target) * 100 : 0}
        color={activity.color}
      />
      {e.rule?.total && (
        <p className="small-muted">
          Total progress: {cumulative} / {e.rule.total} {activity.unit} ·{" "}
          {Math.max(0, e.rule.total - cumulative)} remaining
        </p>
      )}
      <EntryForm
        key={`${activity.id}-${date}-${entries.map((e) => `${e.id}:${e.value}:${e.minutes}`).join()}`}
        activity={activity}
        entry={
          ["session", "frequency"].includes(activity.type)
            ? undefined
            : entries[0]
        }
      />
      {["session", "frequency"].includes(activity.type) &&
        entries.length > 0 && (
          <details>
            <summary>{entries.length} logged sessions</summary>
            {entries.map((x) => (
              <div key={x.id} className="growth-list-row">
                <span>
                  {x.subtype || "Session"} · {x.minutes}m
                </span>
                <small>{x.notes}</small>
              </div>
            ))}
          </details>
        )}
    </Panel>
  );
}
export function GrowthToday({ overview = false }: { overview?: boolean }) {
  const { data, now } = useGrowth();
  const { date } = useTracker();
  const score = calculateScores(data, date, now);
  const groups = [
    [
      "Core today",
      score.evaluated.filter((e) => e.canLog && e.affectsMinimumScore),
    ],
    [
      "This week & month",
      score.evaluated.filter(
        (e) =>
          e.canLog && e.state === "active_required" && !e.affectsMinimumScore,
      ),
    ],
    [
      "Bonus & optional",
      score.evaluated.filter(
        (e) => e.canLog && ["bonus", "active_optional"].includes(e.state),
      ),
    ],
  ] as const;
  const programs = data.programs.filter(
    (p) => programStatus(p, date) === "active",
  );
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <div>
          <span className="eyebrow">PERSONAL GROWTH OS</span>
          <h2>
            {overview ? "A little better, every day." : "Today"}{" "}
            <span className="small-muted">{date}</span>
          </h2>
          <p className="small-muted">
            {programs.map((p) => p.name).join(" · ") ||
              "Your own pace. Your next chapter."}
          </p>
        </div>
        <Link className="btn btn-outline" href="/manage">
          + New activity
        </Link>
      </div>
      <section className="summary-grid four">
        <Stat
          label="Core minimum"
          value={score.total ? `${score.minimumPct}%` : "—"}
          detail={`${score.minimum} / ${score.total} requirements`}
        />
        <Stat
          label="Target progress"
          value={score.total ? `${score.targetPct}%` : "—"}
          detail={score.label}
        />
        <Stat
          label="Extra effort"
          value={score.bonus}
          detail="Optional and early-access activities"
        />
        <Stat
          label="Time recorded"
          value={`${Math.round(data.entries.filter((e) => e.date === date && data.activities.find((a) => a.id === e.activityId)?.legacyId !== "sleep").reduce((sum, e) => sum + e.minutes, 0) + data.workSessions.filter((e) => e.date === date).reduce((sum, e) => sum + e.minutes, 0))}m`}
          detail="Recorded activity and project sessions"
        />
      </section>
      {groups.map(
        ([label, items]) =>
          items.length > 0 && (
            <details
              key={label}
              className="growth-day-group stack"
              open={label !== "Bonus & optional"}
            >
              <summary>
                <div className="section-title">
                  <h2>{label}</h2>
                  <span>{items.length} activities</span>
                </div>
              </summary>
              <div className="growth-cards">
                {items.map((e) => (
                  <ActivityCard
                    key={`${date}-${e.activity.id}`}
                    activity={e.activity}
                  />
                ))}
              </div>
            </details>
          ),
      )}
      {!score.evaluated.some((e) => e.canLog) && (
        <Panel title="Make room for your next chapter">
          <p>
            No activities are scheduled for this date. Create a permanent
            routine or start a program whenever you are ready.
          </p>
          <Link className="text-link" href="/manage">
            Open activity library →
          </Link>
        </Panel>
      )}
      <div className="growth-cards">
        <Panel
          title="Current goals"
          action={
            <Link className="text-link" href="/goals">
              View goals →
            </Link>
          }
        >
          {data.goals
            .filter((g) => g.status === "active")
            .map((g) => (
              <div className="growth-list-row" key={g.id}>
                <strong>{g.name}</strong>
                <span>
                  {g.target} {g.unit}
                </span>
              </div>
            ))}
          <Link className="text-link" href="/eps">
            Original EPS preparation →
          </Link>
        </Panel>
        <Panel
          title="Project work"
          action={
            <Link className="text-link" href="/projects">
              Open projects →
            </Link>
          }
        >
          {data.projects
            .filter((p) => p.status === "active")
            .map((p) => (
              <p key={p.id}>{p.name}</p>
            ))}
          <Link className="text-link" href="/product">
            Original digital product →
          </Link>
        </Panel>
      </div>
    </div>
  );
}
