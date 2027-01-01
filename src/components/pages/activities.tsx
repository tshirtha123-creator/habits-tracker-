"use client";
import { TOTAL_DAYS } from "@/config/challenge";

import { useState } from "react";
import { Edit3, Plus, Trash2 } from "lucide-react";
import { useTracker } from "../provider";
import { HABITS } from "@/config/habits";
import { addDays, formatDate, today } from "@/lib/dates";
import { getHabitRuntimeState } from "@/lib/habit-state";
import { getBonusActivitySummary, weeklyScore } from "@/lib/scoring";
import { Empty, HabitIcon, Panel, Progress, Stat } from "../primitives";
import { Button } from "../ui/button";
import type { Session } from "@/lib/types";
import { Modal } from "./shared";

export function WeeklyActivities() {
  const { state, date } = useTracker();
  return (
    <div className="weekly-activities">
      {(["sport", "coursera"] as const).map((type) => {
        const s = weeklyScore(state, date, type, today());
        const runtime = getHabitRuntimeState(
          HABITS.find((h) => h.id === type)!,
          date,
          state,
        );
        const bonus = getBonusActivitySummary(
          state,
          s.start,
          date < today() ? date : today(),
        ).entries.filter((e) => e.habit.id === type);
        return (
          <Panel
            title={type === "sport" ? "Move your body" : "Keep learning"}
            kicker={`${type.toUpperCase()} · ${s.active ? "WEEKLY GOAL" : runtime.label.toUpperCase()}`}
            key={type}
          >
            {s.active ? (
              <>
                <div className="weekly-goal">
                  <HabitIcon
                    id={type}
                    color={type === "sport" ? "#f2b76c" : "#56c6e7"}
                  />
                  <strong>
                    {s.value}
                    <small> / {s.target} sessions</small>
                  </strong>
                </div>
                <Progress
                  value={(s.value / s.target) * 100}
                  color={type === "sport" ? "#f2b76c" : "#56c6e7"}
                />
                <div className="weekly-quota">
                  <span>
                    Minimum: {s.value} / {s.minimum}
                  </span>
                  <span>
                    Target: {s.value} / {s.target}
                  </span>
                </div>
                <p className="panel-note">
                  {s.status} · {formatDate(s.start)}–{formatDate(s.end)}
                </p>
              </>
            ) : (
              <p className="panel-note">
                {bonus.reduce((sum, e) => sum + e.activities, 0)} bonus sessions
                this week. Official weekly goals begin Day{" "}
                {runtime.activationDay}.
              </p>
            )}
            <SessionButton type={type} />
          </Panel>
        );
      })}
    </div>
  );
}

export function ProjectsView() {
  const { state } = useTracker();
  const [type, setType] = useState<Session["type"] | "all">("all"),
    [editing, setEditing] = useState<Session | null>(null);
  return (
    <>
      <WeeklyActivities />
      <div className="section-toolbar">
        <div className="segmented">
          {(["all", "sport", "coursera", "web", "accounting"] as const).map(
            (t) => (
              <button
                key={t}
                className={type === t ? "selected" : ""}
                onClick={() => setType(t)}
              >
                {t === "all"
                  ? "All activity"
                  : t === "web"
                    ? "Web projects"
                    : t === "accounting"
                      ? "Accounting · bonus"
                      : t[0].toUpperCase() + t.slice(1)}
              </button>
            ),
          )}
        </div>
        <SessionButton type={type === "all" ? "web" : type} />
      </div>
      <div className="summary-grid four">
        <Stat
          label="Sport sessions"
          value={state.sessions.filter((s) => s.type === "sport").length}
          detail={`${state.sessions.filter((s) => s.type === "sport" && s.name === "Running").length} running · ${state.sessions.filter((s) => s.type === "sport" && s.name === "Volleyball").length} volleyball`}
        />
        <Stat
          label="Coursera learning"
          value={`${(state.sessions.filter((s) => s.type === "coursera").reduce((a, s) => a + s.minutes, 0) / 60).toFixed(1)}h`}
        />
        <Stat
          label="Web project hours"
          value={`${(state.sessions.filter((s) => s.type === "web").reduce((a, s) => a + s.minutes, 0) / 60).toFixed(1)}h`}
          detail={`${new Set(state.sessions.filter((s) => s.type === "web").map((s) => s.name)).size} projects worked on`}
        />
        <Stat
          label="Optional accounting"
          value={state.sessions.filter((s) => s.type === "accounting").length}
          detail="Bonus only · Never affects your score"
        />
      </div>
      <Panel title="Work worth recording" kicker="RECENT ACTIVITY">
        {!state.sessions.filter((s) => type === "all" || s.type === type)
          .length ? (
          <Empty
            title="Make room for the next chapter."
            description="Log sport, learning, and project work from Day 1. Early activity is bonus effort until its official phase."
          />
        ) : (
          <div className="session-list">
            {state.sessions
              .filter((s) => type === "all" || s.type === type)
              .map((s) => (
                <SessionRow session={s} key={s.id} edit={() => setEditing(s)} />
              ))}
          </div>
        )}
      </Panel>
      {editing && (
        <SessionEditor
          initial={editing}
          type={editing.type}
          close={() => setEditing(null)}
        />
      )}
    </>
  );
}

function SessionRow({
  session: s,
  edit,
}: {
  session: Session;
  edit: () => void;
}) {
  const { save, state } = useTracker();
  return (
    <div className="session-row">
      <HabitIcon
        id={s.type}
        color={HABITS.find((h) => h.id === s.type)?.color}
      />
      <div>
        <strong>{s.name}</strong>
        <small>
          {[s.module, s.task, s.notes].filter(Boolean).join(" · ") || s.type}
        </small>
        <span>
          {formatDate(s.date)} ·{" "}
          {
            getHabitRuntimeState(
              HABITS.find((h) => h.id === s.type)!,
              s.date,
              state,
            ).label
          }
        </span>
      </div>
      <strong>{s.minutes}m</strong>
      <button
        className="icon-button"
        aria-label={`Edit ${s.name}`}
        onClick={edit}
      >
        <Edit3 size={15} />
      </button>
      <button
        className="icon-button"
        aria-label={`Delete ${s.name}`}
        onClick={() => {
          if (window.confirm("Delete this activity?"))
            void save({ type: "deleteSession", id: s.id }, (state) => ({
              ...state,
              sessions: state.sessions.filter((x) => x.id !== s.id),
            }));
        }}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export function SessionButton({ type }: { type: Session["type"] }) {
  const [open, setOpen] = useState(false);
  const { state, date } = useTracker();
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={
          date > today() ||
          !getHabitRuntimeState(
            HABITS.find((h) => h.id === type)!,
            date,
            state,
          ).canLog
        }
        aria-label={`Log ${type === "web" ? "project work" : type === "accounting" ? "bonus learning" : type + " session"}`}
        onClick={() => setOpen(true)}
      >
        <Plus size={14} />
        Log{" "}
        {type === "web"
          ? "project work"
          : type === "accounting"
            ? "bonus learning"
            : "session"}
      </Button>
      {open && <SessionEditor type={type} close={() => setOpen(false)} />}
    </>
  );
}

function SessionEditor({
  type,
  close,
  initial,
}: {
  type: Session["type"];
  close: () => void;
  initial?: Session;
}) {
  const { state, date, save } = useTracker();
  const [s, setS] = useState<Session>(
    initial ?? {
      id: crypto.randomUUID(),
      date,
      type,
      name: type === "sport" ? "Running" : "",
      module: "",
      task: "",
      minutes: 60,
      notes: "",
    },
  );
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={
        initial
          ? "Edit activity"
          : `Log ${type === "web" ? "project work" : type === "accounting" ? "bonus accounting" : type}`
      }
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          if (
            await save({ type: "session", session: s }, (state) => ({
              ...state,
              sessions: [...state.sessions.filter((x) => x.id !== s.id), s],
            }))
          )
            close();
          setBusy(false);
        }}
      >
        <label>
          {type === "sport"
            ? "Activity"
            : type === "web"
              ? "Project name"
              : "Course name"}
          {type === "sport" ? (
            <select
              aria-label="Activity"
              value={s.name}
              onChange={(e) => setS({ ...s, name: e.target.value })}
            >
              <option>Running</option>
              <option>Volleyball</option>
              <option>Other</option>
            </select>
          ) : (
            <input
              required
              value={s.name}
              maxLength={200}
              onChange={(e) => setS({ ...s, name: e.target.value })}
            />
          )}
        </label>
        {type === "coursera" && (
          <label>
            Module
            <input
              value={s.module}
              maxLength={200}
              onChange={(e) => setS({ ...s, module: e.target.value })}
            />
          </label>
        )}
        {type !== "sport" && (
          <label>
            {type === "web" ? "Task completed" : "Lesson / video completed"}
            <input
              value={s.task}
              maxLength={500}
              onChange={(e) => setS({ ...s, task: e.target.value })}
            />
          </label>
        )}
        <label>
          Activity date
          <input
            type="date"
            required
            value={s.date}
            min={state.settings.startDate}
            max={
              today() < addDays(state.settings.startDate, TOTAL_DAYS - 1)
                ? today()
                : addDays(state.settings.startDate, TOTAL_DAYS - 1)
            }
            onChange={(e) => setS({ ...s, date: e.target.value })}
          />
        </label>
        <label>
          Duration (minutes)
          <input
            type="number"
            required
            min={1}
            max={1440}
            value={s.minutes}
            onChange={(e) => setS({ ...s, minutes: Number(e.target.value) })}
          />
        </label>
        <label>
          Notes
          <textarea
            value={s.notes}
            maxLength={10000}
            onChange={(e) => setS({ ...s, notes: e.target.value })}
          />
        </label>
        <Button disabled={busy} type="submit">
          {busy ? "Saving…" : "Save activity"}
        </Button>
      </form>
    </Modal>
  );
}
