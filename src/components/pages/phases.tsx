"use client";
import { Flag, GraduationCap, Sparkles } from "lucide-react";
import { useTracker } from "../provider";
import { HABITS } from "@/config/habits";
import { PHASES } from "@/config/challenge";
import { addDays, challengeDay, formatDate, today } from "@/lib/dates";
import { aggregate, epsStats } from "@/lib/analytics";
import { BonusSummary } from "../bonus-summary";
import { HabitIcon, Panel, Progress, Stat } from "../primitives";

export function PhasesView() {
  const { state } = useTracker();
  const day = challengeDay(today(), state.settings.startDate);
  return (
    <>
      <div className="phase-cards">
        {PHASES.map((p) => {
          const start = addDays(state.settings.startDate, p.start - 1),
            end = addDays(state.settings.startDate, p.end - 1),
            stats = aggregate(state, start, today() < end ? today() : end),
            current = day >= p.start && day <= p.end;
          return (
            <Panel
              key={p.id}
              className={`phase-card ${current ? "current" : ""}`}
            >
              <div className="phase-card-top">
                <span className="phase-number" style={{ color: p.color }}>
                  0{p.id}
                </span>
                <span className="badge" style={{ color: p.color }}>
                  {day > p.end
                    ? "COMPLETED"
                    : current
                      ? "CURRENT PHASE"
                      : "UPCOMING"}
                </span>
              </div>
              <span className="eyebrow">{p.eyebrow}</span>
              <h2>{p.name}</h2>
              <span className="small-muted">
                Days {p.start}–{p.end} · {formatDate(start)}–{formatDate(end)}
              </span>
              <p>{p.description}</p>
              <Progress value={stats.minimum} color={p.color} />
              <div className="phase-stats">
                <Stat label="Minimum consistency" value={`${stats.minimum}%`} />
                <Stat label="Target consistency" value={`${stats.target}%`} />
                <Stat
                  label="Minimum days"
                  value={`${stats.minimumDays} / ${p.end - p.start + 1}`}
                />
              </div>
              <div className="review-stats">
                <div>
                  <span>EPS videos</span>
                  <strong>{stats.eps}</strong>
                </div>
                <div>
                  <span>Istighfar</span>
                  <strong>{stats.istighfar.toLocaleString()}</strong>
                </div>
                <div>
                  <span>Average sleep</span>
                  <strong>{stats.sleep.toFixed(1)}h</strong>
                </div>
              </div>
              <BonusSummary
                start={start}
                end={today() < end ? today() : end}
                title="Phase extra effort"
              />
              <div className="phase-habits">
                {HABITS.filter((h) => h.start <= p.start).map((h) => (
                  <div key={h.id}>
                    <HabitIcon id={h.id} color={h.color} />
                    <span>{h.name}</span>
                    {h.frequency === "optional" ? (
                      <small>Optional</small>
                    ) : h.start === p.start && p.id !== 1 ? (
                      <span className="micro-badge">NEW</span>
                    ) : h.id === "eps" && p.id === 3 ? (
                      <small>If unfinished</small>
                    ) : h.frequency === "weekly" ? (
                      <small>Weekly</small>
                    ) : null}
                  </div>
                ))}
              </div>
            </Panel>
          );
        })}
      </div>
      <div className="insight-banner">
        <Sparkles size={24} />
        <div>
          <strong>The plan grows. The foundation stays.</strong>
          <p>
            When EPS is complete, redirect those study hours into sport,
            learning, your digital product, and productive web projects.
          </p>
        </div>
      </div>
      <JourneyMilestones />
    </>
  );
}

export function JourneyMilestones() {
  const { state } = useTracker();
  const day = challengeDay(today(), state.settings.startDate),
    eps = epsStats(state, today()),
    product = (state.milestones.filter((m) => m.completed).length / 8) * 100;
  const dates = [1, 7, 14, 15, 30, 35, 36, 45, 60],
    labels = [
      "Challenge started",
      "First week complete",
      "Foundation complete",
      "Build begins",
      "Halfway through",
      "Build complete · EPS goal",
      "Performance begins",
      "75% of the journey",
      "60-day challenge complete",
    ];
  return (
    <Panel title="A journey of meaningful moments">
      <div className="journey-milestones">
        {dates.map((d, i) => (
          <div
            className={
              (d === 1 || d === 15 || d === 36 ? day >= d : day > d)
                ? "reached"
                : ""
            }
            key={d}
          >
            <Flag size={17} />
            <strong>{labels[i]}</strong>
            <small>
              Day {d} · {formatDate(addDays(state.settings.startDate, d - 1))}
            </small>
          </div>
        ))}
        {[25, 50, 75, 100].map((n) => (
          <div
            className={eps.percentage >= n ? "reached" : ""}
            key={`eps-${n}`}
          >
            <GraduationCap size={17} />
            <strong>EPS {n}% complete</strong>
            <small>{Math.ceil((70 * n) / 100)} of 70 lessons</small>
          </div>
        ))}
        {[25, 50, 75, 100].map((n) => (
          <div className={product >= n ? "reached" : ""} key={`product-${n}`}>
            <Flag size={17} />
            <strong>
              {n === 100 ? "Digital product launched" : `Digital product ${n}%`}
            </strong>
            <small>
              {n === 100
                ? "The next chapter begins"
                : "From intention to output"}
            </small>
          </div>
        ))}
      </div>
    </Panel>
  );
}
