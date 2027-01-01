"use client";
import { TOTAL_DAYS } from "@/config/challenge";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTracker } from "./provider";
import {
  addDays,
  challengeDay,
  formatDate,
  phaseForDay,
  today,
  sleepHours,
} from "@/lib/dates";
import { dayData, scoreDay } from "@/lib/scoring";
import { Panel } from "./primitives";
export function DailyChart() {
  const { state } = useTracker();
  const [range, setRange] = useState(14);
  const now = today();
  const current = Math.max(
    1,
    Math.min(TOTAL_DAYS, challengeDay(now, state.settings.startDate)),
  );
  const start = range === TOTAL_DAYS ? 0 : Math.max(0, current - range);
  const data = Array.from({ length: range }, (_, i) => {
    const day = start + i + 1;
    const date = addDays(state.settings.startDate, day - 1);
    const score = date <= now ? scoreDay(state, date) : null;
    return {
      date,
      label: formatDate(date),
      day,
      phase: phaseForDay(day)?.name,
      minimum: score?.minimumPct ?? null,
      target: score?.targetPct ?? null,
    };
  }).filter((x) => x.day <= TOTAL_DAYS);
  const hasProgress = data.some((d) => (d.minimum ?? 0) > 0);
  return (
    <Panel
      title="Consistency over time"
      kicker="THE BIG PICTURE"
      className="chart-panel"
      action={
        <div className="segmented">
          {[7, 14, 30, TOTAL_DAYS].map((n) => (
            <button
              key={n}
              className={range === n ? "selected" : ""}
              onClick={() => setRange(n)}
            >
              {n === TOTAL_DAYS ? "Full year" : `${n} days`}
            </button>
          ))}
        </div>
      }
    >
      <div className="chart-legend">
        <span>
          <i className="legend-dot emerald-dot" />
          Minimum achieved
        </span>
        <span>
          <i className="legend-dot purple-dot" />
          Target achieved
        </span>
        <small>Your effort, one day at a time</small>
      </div>
      <div className="chart-container">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart
            data={data}
            margin={{ top: 12, right: 12, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="minimumFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#35d3a0" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#35d3a0" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--border)"
              vertical={false}
              strokeDasharray="3 5"
            />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--muted)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              minTickGap={32}
              dy={8}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(n) => `${n}%`}
              tick={{ fill: "var(--muted)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="chart-tooltip">
                    <strong>
                      {d.label} · Day {d.day}
                    </strong>
                    <span>{d.phase}</span>
                    <p>
                      Minimum: {d.minimum ?? "—"}%<br />
                      Target: {d.target ?? "—"}%
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="minimum"
              stroke="#35d3a0"
              strokeWidth={2.5}
              fill="url(#minimumFill)"
              dot={false}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="target"
              stroke="#a28bfa"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="transparent"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
        {!hasProgress && (
          <div className="chart-empty">
            <span className="tiny-spark">↗</span>
            <strong>Your story starts with one day.</strong>
            <span>Your first check-in will bring this chart to life.</span>
          </div>
        )}
      </div>
      <div className="chart-footer">
        <span className="live-dot" />
        Minimums protect consistency. Targets help you grow.
      </div>
    </Panel>
  );
}
export function MetricChart({
  kind,
  title,
  color = "#8c9cff",
}: {
  kind:
    "sleep" | "product" | "quran" | "istighfar" | "eps" | "sport" | "coursera";
  title: string;
  color?: string;
}) {
  const { state } = useTracker();
  const data = Array.from({ length: TOTAL_DAYS }, (_, i) => {
    const date = addDays(state.settings.startDate, i);
    const d = dayData(state, date);
    return {
      day: i + 1,
      value:
        kind === "sleep"
          ? sleepHours(d.bedtime, d.wakeTime)
          : kind === "eps"
            ? state.videos.filter(
                (v) => v.completedDate && v.completedDate <= date,
              ).length
            : kind === "sport" || kind === "coursera"
              ? state.sessions.filter((s) => s.type === kind && s.date === date)
                  .length
              : kind === "product"
                ? d.product / 60
                : d[kind],
    };
  }).filter(
    (d) =>
      d.day <=
      Math.max(
        14,
        Math.min(TOTAL_DAYS, challengeDay(today(), state.settings.startDate)),
      ),
  );
  return (
    <Panel title={title}>
      <div className="mini-chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fill: "var(--muted)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "var(--muted)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={30}
            />
            <Tooltip
              contentStyle={{
                background: "var(--panel)",
                border: "1px solid var(--border)",
                borderRadius: 8,
              }}
              labelFormatter={(v) => `Day ${v}`}
            />
            <Bar
              dataKey="value"
              fill={color}
              radius={[3, 3, 0, 0]}
              maxBarSize={18}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
