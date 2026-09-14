"use client";
import { Download } from "lucide-react";
import { useTracker } from "../provider";
import { HABITS } from "@/config/habits";
import { addDays, challengeDay, today } from "@/lib/dates";
import { aggregate, habitConsistency, streak } from "@/lib/analytics";
import { getHabitRuntimeState } from "@/lib/habit-state";
import { BonusSummary } from "../bonus-summary";
import { Panel, Stat } from "../primitives";
import { Button } from "../ui/button";
import { DailyChart, MetricChart } from "../charts";
import { StreakCard } from "../dashboard";
import { JourneyMilestones } from "./phases";

export function AnalyticsView() {
  const { state } = useTracker();
  const now = today(),
    end =
      now < addDays(state.settings.startDate, 59)
        ? now
        : addDays(state.settings.startDate, 59),
    stats = aggregate(state, state.settings.startDate, end),
    self = streak(state, "selfControl", end),
    early = (id: (typeof HABITS)[number]["id"]) =>
      stats.bonus.byHabit.find((e) => e.habit.id === id)?.value ?? 0;
  return (
    <>
      <div className="report-heading">
        <div>
          <span className="eyebrow">
            {challengeDay(now, state.settings.startDate) > 60
              ? "YOUR 60-DAY TRANSFORMATION REPORT"
              : "YOUR JOURNEY SO FAR"}
          </span>
          <h2>More than a percentage.</h2>
          <p>
            Every prayer, every page, every focused hour is part of the person
            you’re becoming.
          </p>
        </div>
        <Button variant="outline" onClick={() => window.print()}>
          <Download size={15} />
          Print report
        </Button>
      </div>
      <div className="summary-grid four">
        <Stat
          label="Minimum consistency"
          value={`${stats.minimum}%`}
          detail={`${stats.minimumDays} protected days`}
        />
        <Stat
          label="Target consistency"
          value={`${stats.target}%`}
          detail={`${stats.targetDays} target days`}
        />
        <Stat
          label="Prayers completed"
          value={`${stats.prayers} / ${stats.days * 5}`}
          detail="5 × elapsed active days"
        />
        <Stat
          label="Istighfar total"
          value={stats.istighfar.toLocaleString()}
        />
        <Stat
          label="Quran pages"
          value={stats.quran}
          detail={`${early("quran")} before activation · ${stats.quran - early("quran")} after activation`}
        />
        <Stat
          label="EPS learning"
          value={`${stats.eps * 2}h`}
          detail={`${stats.eps} / 70 videos · ${Math.round((stats.eps / 70) * 100)}%`}
        />
        <Stat
          label="Digital product"
          value={`${(stats.product / 60).toFixed(1)}h`}
          detail={`${(early("product") / 60).toFixed(1)}h before activation · ${((stats.product - early("product")) / 60).toFixed(1)}h after activation`}
        />
        <Stat
          label="Average sleep"
          value={`${stats.sleep.toFixed(1)}h`}
          detail={`${habitConsistency(state, "sleep", end)}% sleep consistency`}
        />
        <Stat
          label="Self-control streak"
          value={`${self.current} days`}
          detail={`Longest: ${self.longest} days`}
        />
        <Stat
          label="Sport sessions"
          value={stats.sport}
          detail={`${early("sport")} bonus · ${stats.sport - early("sport")} official sessions`}
        />
        <Stat
          label="Coursera sessions"
          value={stats.coursera}
          detail={`${early("coursera")} bonus · ${stats.coursera - early("coursera")} official sessions`}
        />
        <Stat
          label="Productive web work"
          value={`${(stats.web / 60).toFixed(1)}h`}
          detail={`${stats.accounting} optional accounting sessions · ${(stats.accountingMinutes / 60).toFixed(1)}h`}
        />
      </div>
      <BonusSummary
        start={state.settings.startDate}
        end={end}
        title="Extra effort over the journey"
      />
      <DailyChart />
      <div className="analytics-grid">
        <MetricChart kind="sleep" title="Restful sleep · hours" />
        <MetricChart
          kind="eps"
          title="EPS learning · cumulative videos"
          color="#56c6e7"
        />
        <MetricChart
          kind="product"
          title="Digital product · hours"
          color="#a28bfa"
        />
        <MetricChart kind="quran" title="Quran · pages" color="#35d3a0" />
        <MetricChart
          kind="istighfar"
          title="Istighfar · daily repetitions"
          color="#35d3a0"
        />
        <MetricChart kind="sport" title="Sport · sessions" color="#f2b76c" />
        <MetricChart
          kind="coursera"
          title="Coursera · sessions"
          color="#56c6e7"
        />
        <StreakCard />
      </div>
      <Panel title="Habit consistency & streak history">
        <div className="consistency-table">
          <div>
            <strong>Habit</strong>
            <strong>Minimum rate</strong>
            <strong>Current streak</strong>
            <strong>Longest streak</strong>
          </div>
          {HABITS.filter((h) => h.frequency === "daily").map((h) => {
            const s = streak(state, h.id, end);
            const official = getHabitRuntimeState(
              h,
              end,
              state,
            ).officialStreakActive;
            const earlyDays =
              stats.bonus.byHabit.find((e) => e.habit.id === h.id)?.earlyDays ??
              0;
            return (
              <div key={h.id}>
                <span>
                  {h.name}
                  {earlyDays > 0 && (
                    <small className="bonus-text">
                      {" "}
                      · {earlyDays} early activity days
                    </small>
                  )}
                </span>
                <span>
                  {official || s.longest
                    ? `${habitConsistency(state, h.id, end)}%`
                    : "Not started"}
                </span>
                <span>
                  {official || s.longest
                    ? `${s.current} days`
                    : `Starts Day ${h.start}`}
                </span>
                <span>{s.longest} days</span>
              </div>
            );
          })}
        </div>
      </Panel>
      <JourneyMilestones />
    </>
  );
}
