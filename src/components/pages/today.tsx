"use client";
import { ShieldCheck, Trash2 } from "lucide-react";
import { useTracker } from "../provider";
import { challengeDay, formatDate, phaseForDay, today } from "@/lib/dates";
import { activeHabits, dayData, scoreDay } from "@/lib/scoring";
import { HabitsList, BonusHabits } from "../habits";
import { Panel, Ring } from "../primitives";
import { Button } from "../ui/button";
import { BonusSummary } from "../bonus-summary";
import { EPSCard } from "../dashboard";
import { AutoText } from "./shared";
import { WeeklyActivities } from "./activities";

export function TodayView() {
  const { state, date, patchDay, save } = useTracker();
  const score = scoreDay(state, date),
    data = dayData(state, date),
    hasWeekly = activeHabits(state, date).some((h) => h.frequency === "weekly");
  return (
    <div className="content-grid">
      <div className="stack">
        <Panel
          title="Your daily check-in"
          kicker={`DAY ${challengeDay(date, state.settings.startDate)} · ${phaseForDay(challengeDay(date, state.settings.startDate))?.name.toUpperCase()}`}
        >
          <p className="eyebrow">TODAY’S CORE HABITS</p>
          <HabitsList />
        </Panel>
        <Panel
          title="Core progress"
          kicker="TODAY'S REQUIRED HABITS"
          className="core-completion"
        >
          <strong>
            {score.minimumPct}% minimum · {score.targetPct}% target
          </strong>
          <p>
            {score.minimum} / {score.total} required minimums achieved
          </p>
          {score.total > 0 && score.minimum === score.total && (
            <div className="score-message">
              <ShieldCheck size={19} />
              <strong>Foundation protected.</strong>
              <p>
                Core goals complete. You can stop here or add some bonus work.
              </p>
            </div>
          )}
        </Panel>
        {hasWeekly && <WeeklyActivities />}
        <BonusHabits />
        <Panel title="A note to yourself" kicker="DAILY REFLECTION">
          <AutoText
            key={date}
            value={data.note}
            label="Daily note"
            placeholder="What felt good today? What do you want to remember?"
            onSave={(note) => patchDay(date, { note })}
            disabled={date > today()}
          />
          <div className="panel-note">
            Saved automatically when you leave the field.
          </div>
          {state.logs.some((l) => l.date === date) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (
                  window.confirm(
                    `Clear all habits, EPS completions, and sessions for ${formatDate(date)}?`,
                  )
                )
                  void save({ type: "deleteDay", date });
              }}
            >
              <Trash2 size={13} />
              Clear this day
            </Button>
          )}
        </Panel>
      </div>
      <div className="stack">
        <Panel title="Showing up counts." kicker="YOUR CORE DAILY SCORE">
          <div className="score-rings">
            <div>
              <Ring value={score.minimumPct} size={116} />
              <span>Minimums</span>
              <small>
                {score.minimum} / {score.total} achieved
              </small>
            </div>
            <div>
              <Ring value={score.targetPct} size={116} color="#a28bfa" />
              <span>Targets</span>
              <small>
                {score.target} / {score.total} achieved
              </small>
            </div>
          </div>
          <div className="score-message">
            <ShieldCheck size={19} />
            <strong>{date > today() ? "Ready to begin" : score.status}</strong>
            <p>
              Your minimums protect the day. Your targets give it direction.
              Extra effort never raises tomorrow’s requirements.
            </p>
          </div>
        </Panel>
        <EPSCard />
        <BonusSummary start={date} title="Extra effort today" />
      </div>
    </div>
  );
}
