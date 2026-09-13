"use client";
import { ShieldCheck, Trash2 } from "lucide-react";
import { useTracker } from "../provider";
import { challengeDay, formatDate, phaseForDay, today } from "@/lib/dates";
import { dayData, scoreDay } from "@/lib/scoring";
import { HabitsList, InactivePreview } from "../habits";
import { Panel, Ring } from "../primitives";
import { Button } from "../ui/button";
import { EPSCard } from "../dashboard";
import { AutoText } from "./shared";
import { WeeklyActivities, SessionButton } from "./activities";

export function TodayView() {
  const { state, date, patchDay, save } = useTracker();
  const score = scoreDay(state, date),
    data = dayData(state, date),
    phase3 = challengeDay(date, state.settings.startDate) >= 36;
  return (
    <div className="content-grid">
      <div className="stack">
        <Panel
          title="Your daily check-in"
          kicker={`DAY ${challengeDay(date, state.settings.startDate)} · ${phaseForDay(challengeDay(date, state.settings.startDate))?.name.toUpperCase()}`}
        >
          <HabitsList />
        </Panel>
        {phase3 && (
          <>
            <WeeklyActivities />
            <Panel
              title="Productive work & bonus learning"
              kicker="AFTER YOUR FOUNDATION"
            >
              <div className="weekly-activities">
                <div>
                  <h3>Web projects</h3>
                  <p className="panel-note">
                    A suggested 2–3 hours when possible. No hard daily minimum.
                  </p>
                  <SessionButton type="web" />
                </div>
                <div>
                  <h3>Accounting · Optional</h3>
                  <p className="panel-note">
                    Only when you have room. Never reduces your daily score.
                  </p>
                  <SessionButton type="accounting" />
                </div>
              </div>
            </Panel>
          </>
        )}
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
        <Panel title="Showing up counts." kicker="YOUR DAILY SCORE">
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
        {!phase3 && <InactivePreview />}
      </div>
    </div>
  );
}
