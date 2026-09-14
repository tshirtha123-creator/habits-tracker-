"use client";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  Flame,
  Flag,
  GraduationCap,
  Lock,
  MoreHorizontal,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useTracker } from "./provider";
import { aggregate, epsStats, habitConsistency, streak } from "@/lib/analytics";
import {
  addDays,
  challengeDay,
  datesBetween,
  formatDate,
  phaseForDay,
  today,
  weekBounds,
} from "@/lib/dates";
import {
  activeHabits,
  getHabitMatrixState,
  dailyActivity,
  habitValue,
  ruleFor,
  scoreDay,
} from "@/lib/scoring";
import { getHabitRuntimeState } from "@/lib/habit-state";
import { BonusSummary } from "./bonus-summary";
import { HABITS } from "@/config/habits";
import { PHASES } from "@/config/challenge";
import {
  ArrowLink,
  HabitIcon,
  Panel,
  Progress,
  Ring,
  Stat,
} from "./primitives";
import { DailyChart } from "./charts";
import { HabitsList } from "./habits";
import { Button } from "./ui/button";
export function Dashboard() {
  const { state, date } = useTracker();
  const router = useRouter();
  const now = today(),
    day = challengeDay(now, state.settings.startDate),
    phase = phaseForDay(Math.max(1, Math.min(60, day)))!;
  const score = scoreDay(state, date),
    end =
      now < addDays(state.settings.startDate, 59)
        ? now
        : addDays(state.settings.startDate, 59),
    week = weekBounds(now, state.settings.weekStart);
  const overall = aggregate(state, state.settings.startDate, end),
    weekly = aggregate(state, week.start, end < week.end ? end : week.end),
    phaseStats = aggregate(
      state,
      addDays(state.settings.startDate, phase.start - 1),
      end,
    ),
    recent = datesBetween(addDays(now, -6), now).filter(
      (d) =>
        d >= state.settings.startDate &&
        d <= addDays(state.settings.startDate, 59),
    );
  const weight = recent.reduce((a, _, i) => a + i + 1, 0);
  const todayScore = scoreDay(
    state,
    day < 1 ? state.settings.startDate : now > end ? end : now,
  );
  const momentum = weight
    ? Math.round(
        recent.reduce(
          (a, d, i) => a + scoreDay(state, d).minimumPct * (i + 1),
          0,
        ) / weight,
      )
    : 0;
  const metrics = [
    {
      label: "TODAY",
      value: day < 1 ? 0 : todayScore.minimumPct,
      color: "#35d3a0",
      detail: `${todayScore.minimum} of ${todayScore.total} minimums reached`,
      tag: "Daily intention",
    },
    {
      label: "THIS WEEK",
      value: weekly.minimum,
      color: "#56c6e7",
      detail: `${weekly.minimumDays} consistent days`,
      tag: "Keep showing up",
    },
    {
      label: `PHASE ${phase.id}`,
      value: phaseStats.minimum,
      color: "#a28bfa",
      detail: `${phaseStats.minimumDays} of ${phase.end - phase.start + 1} days protected`,
      tag: phase.name,
    },
    {
      label: "THE FULL JOURNEY",
      value: overall.minimum,
      color: "#e6b873",
      detail: `${Math.max(0, Math.min(day, 60))} of 60 days elapsed`,
      tag: "One day at a time",
    },
    {
      label: "MOMENTUM",
      value: momentum,
      color: "#9eaafb",
      detail: "Weighted 7-day consistency",
      tag: "Build your rhythm",
    },
  ];
  return (
    <>
      <div className="metrics-row">
        {metrics.map((m) => (
          <div className="metric-card" key={m.label}>
            <div className="metric-title">
              {m.label}
              <ArrowUpRight size={13} />
            </div>
            <div className="metric-main">
              <Ring value={m.value} color={m.color} />
              <div>
                <strong>{m.tag}</strong>
                <small>{m.detail}</small>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-primary">
          <DailyChart />
          <Panel
            title="Your daily essentials"
            kicker="PROTECT THE FOUNDATION"
            action={
              <ArrowLink onClick={() => router.push("/today")}>
                Full check-in
              </ArrowLink>
            }
          >
            <div className="habits-date">
              <span>
                <CalendarDays size={13} />
                {formatDate(date, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </span>
              <span className="badge subtle">
                {day < 1 ? "READY WHEN YOU ARE" : score.status.toUpperCase()}
              </span>
            </div>
            <HabitsList compact />
            <div className="daily-bottom">
              <div>
                <span className="live-dot" />
                <span>
                  {score.minimum === score.total && score.total
                    ? "Foundation protected. You showed up."
                    : "The minimum is enough to keep moving."}
                </span>
              </div>
              <span>
                <strong>{score.minimum}</strong> / {score.total} minimums
              </span>
            </div>
          </Panel>
        </div>
        <div className="dashboard-secondary">
          <WeekCard />
          <BonusSummary start={date} title="Extra effort today" hideEmpty />
          <EPSCard />
          <div className="quote-card">
            <Sparkles size={18} />
            <p>
              “You don’t have to be perfect.
              <br />
              You just have to be consistent.”
            </p>
            <span>YOUR REMINDER FOR TODAY</span>
            <div className="quote-orbit" />
          </div>
        </div>
      </div>
      {day >= 15 && <ProductSummary />}
      <HabitMatrix />
      <div className="bottom-grid">
        <StreakCard />
        <TopHabits />
        <MilestonesCard />
      </div>
      <div className="reflection-banner">
        <div className="reflection-icon">
          <BookOpen size={21} />
        </div>
        <div>
          <strong>A few minutes of reflection. A better week ahead.</strong>
          <p>Notice what worked, make one adjustment, and keep going.</p>
        </div>
        <Button variant="outline" onClick={() => router.push("/reviews")}>
          Weekly reflection
          <ArrowRight size={15} />
        </Button>
      </div>
    </>
  );
}
function ProductSummary() {
  const { state } = useTracker();
  const router = useRouter();
  const minutes = habitValue(state, today(), "product");
  const total = aggregate(state, state.settings.startDate, today()).product;
  const complete = state.milestones.filter((m) => m.completed).length;
  return (
    <Panel
      title="Your digital product"
      kicker="BUILD TOWARD A LAUNCH"
      className="dashboard-product"
      action={
        <ArrowLink onClick={() => router.push("/product")}>
          Open project
        </ArrowLink>
      }
    >
      <div className="product-summary">
        <Ring value={(complete / 8) * 100} color="#a28bfa" />
        <Stat
          label="Current milestone"
          value={state.milestones.find((m) => !m.completed)?.name ?? "Launched"}
        />
        <Stat
          label="Today’s focused work"
          value={`${Math.floor(minutes / 60)}h ${minutes % 60}m`}
          detail="1h minimum · 2h target"
        />
        <Stat label="Total invested" value={`${(total / 60).toFixed(1)}h`} />
        <Stat
          label="Project progress"
          value={`${Math.round((complete / 8) * 100)}%`}
          detail={`${complete} of 8 milestones`}
        />
      </div>
    </Panel>
  );
}
export function WeekCard() {
  const { state } = useTracker();
  const now = today(),
    anchor =
      now < state.settings.startDate
        ? state.settings.startDate
        : now > addDays(state.settings.startDate, 59)
          ? addDays(state.settings.startDate, 59)
          : now;
  const { start, end } = weekBounds(anchor, state.settings.weekStart);
  const stats = aggregate(state, start, now < end ? now : end);
  return (
    <Panel
      title="This week"
      action={
        <span className="small-muted">
          {formatDate(start)} – {formatDate(end, { day: "numeric" })}
        </span>
      }
    >
      <div className="week-stats">
        <strong>
          {stats.minimum}
          <span>%</span>
        </strong>
        <span>minimum consistency</span>
        <TrendingUp size={18} />
      </div>
      <div className="week-bars">
        {datesBetween(start, end).map((d) => {
          const s = scoreDay(state, d),
            active = activeHabits(state, d).length > 0;
          return (
            <div key={d} className={d === now ? "today" : ""}>
              <div
                className="week-bar-track"
                title={`${formatDate(d)}: ${active && d <= now ? s.minimumPct + "%" : "Not started"}`}
              >
                <span style={{ height: `${d <= now ? s.minimumPct : 0}%` }} />
                {d === now && <i />}
              </div>
              <small>{formatDate(d, { weekday: "short" }).slice(0, 1)}</small>
              <span className="week-date">
                {formatDate(d, { day: "numeric" })}
              </span>
            </div>
          );
        })}
      </div>
      <div className="week-summary">
        <span>
          <i className="legend-dot emerald-dot" />
          {stats.minimumDays} minimum days
        </span>
        <span>
          <i className="legend-dot purple-dot" />
          {stats.targetDays} target days
        </span>
      </div>
    </Panel>
  );
}
export function EPSCard() {
  const { state } = useTracker();
  const router = useRouter();
  const eps = epsStats(state, today());
  return (
    <Panel
      className="eps-card"
      kicker="YOUR MAIN MISSION"
      title="EPS preparation"
      action={
        <span className="icon-tile cyan">
          <GraduationCap size={20} />
        </span>
      }
    >
      <div className="eps-big">
        <strong>
          {eps.count}
          <span> / 70</span>
        </strong>
        <span className="badge cyan-badge">
          {eps.status === "Completed"
            ? "COMPLETED"
            : `${eps.percentage}% COMPLETE`}
        </span>
      </div>
      <Progress value={eps.percentage} color="#56c6e7" />
      <div className="eps-categories">
        <div>
          <span>
            <i className="legend-dot cyan-dot" />
            Main EPS
          </span>
          <strong>
            {eps.main}
            <small> / 60</small>
          </strong>
        </div>
        <div>
          <span>
            <i className="legend-dot purple-dot" />
            Science Education
          </span>
          <strong>
            {eps.science}
            <small> / 10</small>
          </strong>
        </div>
      </div>
      <div className="eps-stats">
        <Stat label="Study hours" value={`${eps.hours}h`} />
        <Stat label="Remaining" value={eps.remaining} />
        <Stat label="Daily target" value="2 videos" />
      </div>
      <div className="eps-insight">
        <Flag size={15} />
        <span>
          {eps.count === 70
            ? "EPS PROGRAM COMPLETED. Make room for what’s next."
            : `2 videos a day. All 70 by ${formatDate(addDays(state.settings.startDate, 34))}.`}
        </span>
      </div>
      <button className="card-link" onClick={() => router.push("/eps")}>
        Open EPS tracker
        <ArrowRight size={15} />
      </button>
    </Panel>
  );
}
export function HabitMatrix() {
  const { state, setDate } = useTracker();
  const router = useRouter();
  const [start, end] = [
    state.settings.startDate,
    addDays(state.settings.startDate, 59),
  ];
  return (
    <Panel
      title="Every small action adds up."
      kicker="YOUR 60-DAY HABIT MATRIX"
      className="matrix-panel"
      action={
        <span className="small-muted">
          {formatDate(start)} — {formatDate(end)}
        </span>
      }
    >
      <div className="matrix-scroll">
        <table className="habit-matrix">
          <thead>
            <tr className="phase-row">
              <th className="sticky-col" rowSpan={2}>
                DAILY HABITS
              </th>
              {PHASES.map((p) => (
                <th
                  key={p.id}
                  colSpan={p.end - p.start + 1}
                  style={{ color: p.color, background: `${p.color}12` }}
                >
                  PHASE {p.id} · {p.name.toUpperCase()}
                </th>
              ))}
              <th rowSpan={2}>RATE</th>
              <th rowSpan={2}>
                <Flame size={13} />
              </th>
            </tr>
            <tr className="day-row">
              {Array.from({ length: 60 }, (_, i) => (
                <th
                  key={i}
                  className={addDays(start, i) === today() ? "current-day" : ""}
                >
                  {i + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HABITS.map((h) => (
              <tr key={h.id}>
                <th className="sticky-col">
                  <HabitIcon id={h.id} color={h.color} />
                  <span>{h.name}</span>
                  {h.frequency === "weekly" && <small>WK</small>}
                  {h.frequency === "optional" && <small>+</small>}
                </th>
                {Array.from({ length: 60 }, (_, i) => {
                  const d = addDays(start, i),
                    runtime = getHabitRuntimeState(h, d, state),
                    value =
                      runtime.state === "bonus" ||
                      runtime.state === "active_optional"
                        ? dailyActivity(state, d, h).value
                        : habitValue(state, d, h.id),
                    r = ruleFor(state, d, h),
                    status = getHabitMatrixState(state, d, h, today());
                  const label = status.replaceAll("_", " ");
                  return (
                    <td key={i}>
                      <button
                        className={`matrix-cell ${status}`}
                        aria-label={`${h.name}, Day ${i + 1}, ${formatDate(d)}: ${label}`}
                        title={`${h.name} · ${formatDate(d)} · ${label} · ${runtime.label} · ${value} ${h.unit}${runtime.state === "active_required" ? ` / ${r.target} target` : ""}`}
                        onClick={() => {
                          setDate(d);
                          router.push("/today");
                        }}
                      >
                        {status === "target" ||
                        status === "exceeded" ||
                        status === "bonus_completed" ||
                        status === "optional_completed" ||
                        status === "completed_program" ? (
                          <Check size={10} strokeWidth={3} />
                        ) : status === "minimum" ? (
                          "•"
                        ) : status === "inactive" ? (
                          "–"
                        ) : status === "weekly" ? (
                          "·"
                        ) : (
                          ""
                        )}
                      </button>
                    </td>
                  );
                })}
                <td className="matrix-rate">
                  {h.frequency === "daily" &&
                  ["active_required", "completed"].includes(
                    getHabitRuntimeState(
                      h,
                      today() < end ? today() : end,
                      state,
                    ).state,
                  )
                    ? `${habitConsistency(state, h.id, today())}%`
                    : "—"}
                </td>
                <td className="matrix-streak">
                  {h.frequency === "daily" &&
                  ["active_required", "completed"].includes(
                    getHabitRuntimeState(
                      h,
                      today() < end ? today() : end,
                      state,
                    ).state,
                  )
                    ? streak(state, h.id, today()).current
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="matrix-legend">
        <span>
          <i className="legend-square target" />
          Target
        </span>
        <span>
          <i className="legend-square minimum" />
          Minimum
        </span>
        <span>
          <i className="legend-square exceeded" />
          Exceeded
        </span>
        <span>
          <i className="legend-square empty" />
          Not logged
        </span>
        <span>
          <i className="legend-square inactive" />
          Inactive / future
        </span>
        <span>
          <i className="legend-square bonus_empty" />
          Bonus available
        </span>
        <span>
          <i className="legend-square bonus_completed" />
          Bonus recorded
        </span>
        <span>
          <i className="legend-square optional_completed" />
          Optional recorded
        </span>
        <span>
          <i className="legend-square required_missed" />
          Required missed
        </span>
        <span>
          <i className="legend-square completed_program" />
          Program completed
        </span>
        <small>
          Click any day to view or log · Weekly goals use weekly totals
        </small>
      </div>
    </Panel>
  );
}
export function StreakCard() {
  const { state } = useTracker();
  const habits = HABITS.filter(
    (h) =>
      h.frequency === "daily" &&
      getHabitRuntimeState(h, today(), state).officialStreakActive,
  )
    .map((h) => ({ ...h, ...streak(state, h.id, today()) }))
    .sort((a, b) => b.current - a.current)
    .slice(0, 5);
  return (
    <Panel
      title="Keep the chain going"
      kicker="ACTIVE STREAKS"
      action={<Flame size={18} className="orange-text" />}
    >
      <div className="streak-list">
        {habits.map((h) => (
          <div key={h.id}>
            <HabitIcon id={h.id} color={h.color} />
            <div>
              <strong>{h.name}</strong>
              <small>Best: {h.longest} days</small>
            </div>
            <span>
              {h.current}
              <small> days</small>
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
export function TopHabits() {
  const { state } = useTracker();
  const habits = HABITS.filter(
    (h) =>
      h.frequency === "daily" &&
      h.start <= Math.max(1, challengeDay(today(), state.settings.startDate)),
  )
    .map((h) => ({ ...h, rate: habitConsistency(state, h.id, today()) }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 5);
  return (
    <Panel
      title="Your strongest foundations"
      kicker="HABIT CONSISTENCY"
      action={<Target size={17} className="small-muted" />}
    >
      <div className="top-habits">
        {habits.map((h, i) => (
          <div key={h.id}>
            <span className="rank">0{i + 1}</span>
            <div>
              <div>
                <strong>{h.name}</strong>
                <span>{h.rate}%</span>
              </div>
              <Progress value={h.rate} color={h.color} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
export function MilestonesCard() {
  const { state } = useTracker();
  const day = challengeDay(today(), state.settings.startDate),
    eps = epsStats(state, today()),
    product = (state.milestones.filter((m) => m.completed).length / 8) * 100;
  const milestones = [
    {
      name: "The first step",
      detail: "Day 1 · Challenge begins",
      done: day >= 1,
    },
    {
      name: "One week of showing up",
      detail: "Day 7 · First week complete",
      done: day > 7,
    },
    {
      name: "Foundation built",
      detail: "Day 14 · Phase 1 complete",
      done: day > 14,
    },
    {
      name: "Halfway through EPS",
      detail: "35 / 70 videos completed",
      done: eps.count >= 35,
    },
    {
      name: "Your product, in the world",
      detail: "Digital product launched",
      done: product === 100,
    },
  ];
  return (
    <Panel
      title="Moments that matter"
      kicker="JOURNEY MILESTONES"
      action={<MoreHorizontal size={19} className="small-muted" />}
    >
      <div className="milestone-list">
        {milestones.map((m, i) => (
          <div key={m.name}>
            <span className={`milestone-node ${m.done ? "complete" : ""}`}>
              {m.done ? (
                <Check size={12} />
              ) : i === 0 ? (
                <Flag size={13} />
              ) : (
                <Lock size={11} />
              )}
            </span>
            <div>
              <strong>{m.name}</strong>
              <small>{m.detail}</small>
            </div>
            {m.done && <Check size={13} className="emerald-text" />}
          </div>
        ))}
      </div>
    </Panel>
  );
}
