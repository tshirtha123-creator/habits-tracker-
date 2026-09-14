"use client";
import { useState } from "react";
import { Check, ChevronRight, Minus, Plus } from "lucide-react";
import { HABITS, PRAYERS } from "@/config/habits";
import { useTracker } from "./provider";
import {
  activeHabits,
  achievement,
  dayData,
  habitValue,
  ruleFor,
  dailyActivity,
} from "@/lib/scoring";
import { getHabitRuntimeState } from "@/lib/habit-state";
import { SessionButton } from "./pages/activities";
import { sleepHours, today } from "@/lib/dates";
import type { Habit } from "@/lib/types";
import { HabitIcon, Progress, Panel, CheckMark } from "./primitives";
import { Button } from "./ui/button";
import Link from "next/link";
export function NumberField({
  value,
  onCommit,
  label,
  step = 1,
  max = 1000000,
  disabled = false,
}: {
  value: number;
  onCommit: (n: number) => void;
  label: string;
  step?: number;
  max?: number;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      aria-label={label}
      className="number-field"
      type="number"
      min={0}
      max={max}
      step={step}
      value={draft ?? value}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null) {
          const n = Number(draft);
          if (Number.isFinite(n) && n >= 0 && n <= max) onCommit(n);
          setDraft(null);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
export function HabitsList({ compact = false }: { compact?: boolean }) {
  const { state, date } = useTracker();
  return (
    <div className={compact ? "habits-list compact" : "habits-list"}>
      {activeHabits(state, date)
        .filter((h) => h.frequency === "daily")
        .map((h) => (
          <HabitRow key={`${date}-${h.id}`} habit={h} compact={compact} />
        ))}
    </div>
  );
}
export function HabitRow({
  habit: h,
  compact,
}: {
  habit: Habit;
  compact: boolean;
}) {
  const { state, date, patchDay, save } = useTracker();
  const d = dayData(state, date),
    rule = ruleFor(state, date, h),
    value = habitValue(state, date, h.id),
    level = achievement(value, rule, h.id),
    runtime = getHabitRuntimeState(h, date, state),
    bonus = runtime.state === "bonus",
    activity = dailyActivity(state, date, h),
    disabled = date > today() || !runtime.canLog;
  const [expanded, setExpanded] = useState(!compact);
  const status = bonus
    ? activity.activities
      ? "Bonus activity recorded"
      : "Optional · Log early activity"
    : value >= rule.minimum
      ? level === "exceeded"
        ? "Exceeded target"
        : level === "target"
          ? "Target achieved"
          : "Minimum achieved"
      : value > 0
        ? "In progress"
        : "Not logged";
  const suffix = h.id === "sleep" ? "h" : h.id === "product" ? "min" : h.unit;
  const shown = bonus
    ? activity.activities
      ? activity.detail
      : "Optional today"
    : h.id === "selfControl"
      ? d.selfControl === null
        ? "Not logged"
        : d.selfControl
          ? "Successful"
          : "Not successful"
      : h.id === "wake"
        ? d.wakeTime || "—"
        : `${Number(value.toFixed(1)).toLocaleString()} / ${rule.target.toLocaleString()} ${suffix}`;
  const quickAction = () => {
    if (h.id === "istighfar")
      patchDay(date, { istighfar: Math.min(1000000, d.istighfar + 100) });
    else if (h.id === "quran")
      patchDay(date, { quran: Math.min(10000, d.quran + 1) });
    else if (h.id === "product")
      patchDay(date, { product: Math.min(1440, d.product + 30) });
    else if (h.id === "selfControl")
      patchDay(date, { selfControl: !d.selfControl });
    else setExpanded(!expanded);
  };
  return (
    <div
      className={`habit-row ${bonus ? "bonus-habit" : ""} ${expanded ? "expanded" : ""}`}
    >
      <div className="habit-summary">
        <HabitIcon id={h.id} color={h.color} />
        <button
          className="habit-name"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
        >
          <strong>
            {h.name}
            {bonus && <span className="micro-badge bonus-badge">BONUS</span>}
          </strong>
          <small>
            {bonus
              ? `Activates in Phase ${runtime.activationPhase} · Day ${h.start}`
              : compact
                ? value
                  ? status
                  : h.id === "sleep"
                    ? "7–8 hours of restorative rest"
                    : h.subtitle
                : h.id === "selfControl" && !state.settings.privateLabels
                  ? "Avoid masturbation"
                  : h.subtitle}
          </small>
        </button>
        <div className="habit-value">
          <span>{shown}</span>
          {!bonus && (
            <Progress value={(value / rule.target) * 100} color={h.color} />
          )}
        </div>
        <button
          className={`habit-quick ${value >= rule.target ? "done" : ""}`}
          aria-label={`Quick log ${h.name}`}
          disabled={disabled}
          onClick={quickAction}
        >
          {value >= rule.target ? (
            <Check size={16} />
          ) : h.id === "istighfar" ? (
            "+100"
          ) : h.id === "quran" ? (
            "+1"
          ) : h.id === "product" ? (
            "+30"
          ) : (
            <Plus size={16} />
          )}
        </button>
      </div>
      {expanded && (
        <div className="habit-detail">
          {bonus ? (
            <p className="panel-note">
              {runtime.label}. Extra activity is optional and never changes your
              core score.
            </p>
          ) : (
            <div className="rule-line">
              <span>
                Minimum{" "}
                <strong>
                  {rule.minimum} {suffix}
                </strong>
              </span>
              <span>
                Target{" "}
                <strong>
                  {h.id === "sleep"
                    ? "7–8 h"
                    : h.id === "wake"
                      ? "08:00–09:00"
                      : `${rule.target} ${suffix}`}
                </strong>
              </span>
              <span>
                Maximum{" "}
                <strong>
                  {rule.maximum ?? "Open"} {rule.maximum ? suffix : ""}
                </strong>
              </span>
            </div>
          )}
          {h.id === "prayer" && (
            <div className="prayer-checks">
              {PRAYERS.map((prayer, i) => (
                <button
                  className={d.prayers[i] ? "checked" : ""}
                  key={prayer}
                  role="checkbox"
                  aria-checked={d.prayers[i]}
                  disabled={disabled}
                  onClick={() =>
                    patchDay(date, {
                      prayers: d.prayers.map((v, j) => (j === i ? !v : v)),
                    })
                  }
                >
                  <CheckMark checked={d.prayers[i]} />
                  {prayer}
                </button>
              ))}
            </div>
          )}
          {(h.id === "istighfar" || h.id === "quran" || h.id === "product") && (
            <div className="counter-controls">
              <button
                className="icon-button"
                aria-label={`Decrease ${h.name}`}
                disabled={disabled || value === 0}
                onClick={() =>
                  patchDay(date, {
                    [h.id]: Math.max(0, value - (h.id === "product" ? 30 : 1)),
                  })
                }
              >
                <Minus size={15} />
              </button>
              <NumberField
                value={value}
                onCommit={(n) => patchDay(date, { [h.id]: Math.round(n) })}
                label={`${h.name} ${suffix}`}
                max={
                  h.id === "product" ? 1440 : h.id === "quran" ? 10000 : 1000000
                }
                disabled={disabled}
              />
              <span>{suffix}</span>
              {(h.id === "istighfar"
                ? [10, 33, 100, 500]
                : h.id === "quran"
                  ? [1, 2, 5]
                  : [30, 60, 120]
              ).map((n) => (
                <Button
                  key={n}
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() =>
                    patchDay(date, {
                      [h.id]: Math.min(
                        h.id === "product"
                          ? 1440
                          : h.id === "quran"
                            ? 10000
                            : 1000000,
                        value + n,
                      ),
                    })
                  }
                >
                  +{n}
                  {h.id === "product" ? "m" : ""}
                </Button>
              ))}
            </div>
          )}
          {(h.id === "sleep" || h.id === "wake") && (
            <div className="sleep-controls">
              {h.id === "sleep" && (
                <label>
                  Bedtime
                  <input
                    type="time"
                    aria-label="Bedtime"
                    disabled={disabled}
                    value={d.bedtime}
                    onChange={(e) =>
                      patchDay(date, { bedtime: e.target.value })
                    }
                  />
                </label>
              )}
              <label>
                Wake-up time
                <input
                  type="time"
                  aria-label={
                    h.id === "wake" ? "Morning wake-up time" : "Wake-up time"
                  }
                  disabled={disabled}
                  value={d.wakeTime}
                  onChange={(e) =>
                    patchDay(date, {
                      wakeTime: e.target.value,
                      ...(h.id === "wake"
                        ? { morningRoutineLogged: Boolean(e.target.value) }
                        : {}),
                    })
                  }
                />
              </label>
              {h.id === "wake" &&
                bonus &&
                d.wakeTime &&
                !d.morningRoutineLogged && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={() =>
                      patchDay(date, { morningRoutineLogged: true })
                    }
                  >
                    Log morning routine
                  </Button>
                )}
              {h.id === "sleep" && (
                <strong>
                  {sleepHours(d.bedtime, d.wakeTime).toFixed(1)}
                  <small> hours</small>
                </strong>
              )}
            </div>
          )}
          {h.id === "selfControl" && (
            <div className="binary-controls">
              <Button
                disabled={disabled}
                variant={d.selfControl === true ? "default" : "outline"}
                onClick={() => patchDay(date, { selfControl: true })}
              >
                <Check size={15} />
                Successful day
              </Button>
              <Button
                disabled={disabled}
                variant={d.selfControl === false ? "default" : "outline"}
                onClick={() => patchDay(date, { selfControl: false })}
              >
                Not successful
              </Button>
              {d.selfControl !== null && (
                <button
                  disabled={disabled}
                  className="text-link"
                  onClick={() => patchDay(date, { selfControl: null })}
                >
                  Clear
                </button>
              )}
            </div>
          )}
          {h.id === "eps" && (
            <div className="eps-quick-list">
              {state.videos
                .filter((v) => v.completedDate === date)
                .map((v) => (
                  <div key={v.id}>
                    <Check size={14} />
                    {v.title}
                    <button
                      disabled={disabled}
                      className="text-link"
                      onClick={() =>
                        save(
                          { type: "video", id: v.id, completedDate: null },
                          (s) => ({
                            ...s,
                            videos: s.videos.map((x) =>
                              x.id === v.id ? { ...x, completedDate: null } : x,
                            ),
                          }),
                        )
                      }
                    >
                      Undo
                    </button>
                  </div>
                ))}
              <Button
                variant="outline"
                size="sm"
                disabled={
                  disabled ||
                  value >= 2 ||
                  !state.videos.some((v) => !v.completedDate)
                }
                onClick={() => {
                  const v = state.videos.find((v) => !v.completedDate);
                  if (v)
                    void save(
                      { type: "video", id: v.id, completedDate: date },
                      (s) => ({
                        ...s,
                        videos: s.videos.map((x) =>
                          x.id === v.id ? { ...x, completedDate: date } : x,
                        ),
                      }),
                    );
                }}
              >
                <Plus size={14} />
                Complete next video
              </Button>
              <Link className="text-link" href="/eps">
                Choose a video
                <ChevronRight size={13} />
              </Link>
            </div>
          )}
          <span
            className={`habit-status ${value >= rule.minimum ? "success" : ""}`}
          >
            {disabled ? "Available on this date" : status}
          </span>
        </div>
      )}
    </div>
  );
}
export function BonusHabits() {
  const { state, date } = useTracker();
  const habits = HABITS.filter((h) => {
    const runtime = getHabitRuntimeState(h, date, state);
    return runtime.state === "bonus" || runtime.state === "active_optional";
  });
  if (!habits.length) return null;
  return (
    <Panel
      title="Bonus / extra effort"
      kicker="WANT TO DO MORE?"
      className="bonus-panel"
    >
      <p className="panel-note">
        Core goals come first. Extra activities are optional.
      </p>
      <div className="habits-list">
        {habits.map((h) =>
          h.frequency === "daily" ? (
            <HabitRow key={`${date}-${h.id}`} habit={h} compact={false} />
          ) : (
            <div className="bonus-session" key={h.id}>
              <HabitIcon id={h.id} color={h.color} />
              <div>
                <h3>{h.name}</h3>
                <span className="micro-badge bonus-badge">
                  {getHabitRuntimeState(h, date, state).label}
                </span>
                <p className="panel-note">
                  {h.frequency === "optional"
                    ? h.id === "web"
                      ? "Optional professional work"
                      : "Optional learning"
                    : `Activates in Phase ${getHabitRuntimeState(h, date, state).activationPhase} · Weekly goal`}
                </p>
                {dailyActivity(state, date, h).activities > 0 && (
                  <p className="bonus-text">
                    {dailyActivity(state, date, h).detail}
                  </p>
                )}
                {(h.id === "sport" ||
                  h.id === "coursera" ||
                  h.id === "web" ||
                  h.id === "accounting") && <SessionButton type={h.id} />}
              </div>
            </div>
          ),
        )}
      </div>
      <p className="panel-note">
        Future habits are optional until their official phase. Bonus activity
        never lowers your core score.
      </p>
    </Panel>
  );
}
