"use client";
import { useEffect, useState } from "react";
import { useGrowth } from "./provider";
import { useTracker } from "../provider";
import { withLegacy } from "@/lib/growth/legacy";
import { calculateScores, calculateGoalPace } from "@/lib/growth/runtime";
import { datesBetween, difference } from "@/lib/dates";
import type { GrowthState } from "@/lib/growth/types";
import { Stat } from "../primitives";
export function PeriodSummary({
  from,
  to,
  programId = "",
}: {
  from: string;
  to: string;
  programId?: string;
}) {
  const { now } = useGrowth();
  const { state: old } = useTracker();
  const [data, setData] = useState<GrowthState | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const c = new AbortController();
    async function load() {
      try {
        const r = await fetch(`/api/growth?from=${from}&to=${to}`, {
          signal: c.signal,
        });
        const b = await r.json();
        if (!r.ok) throw Error(b.error);
        setData(withLegacy(b, old));
        setError("");
      } catch (e) {
        if (!c.signal.aborted)
          setError(e instanceof Error ? e.message : "Summary unavailable");
      }
    }
    if (from && to && difference(to, from) >= 0 && difference(to, from) <= 366)
      void load();
    return () => c.abort();
  }, [from, to, old]);
  if (error)
    return (
      <p role="alert" className="small-muted">
        {error}
      </p>
    );
  if (!data)
    return (
      <p className="small-muted" role="status">
        Preparing period summary…
      </p>
    );
  const s = {
    ...data,
    activities: data.activities.filter(
      (a) =>
        !programId ||
        data.rules.some(
          (r) => r.activityId === a.id && r.programId === programId,
        ),
    ),
    rules: data.rules.filter((r) => !programId || r.programId === programId),
    entries: data.entries.filter(
      (e) => !programId || e.rule?.programId === programId,
    ),
  };
  const days =
    difference(to, from) <= 366 ? datesBetween(from, to < now ? to : now) : [];
  const scores = days
    .map((d) => calculateScores(s, d, now))
    .filter((d) => d.total);
  const entries = s.entries.filter((e) => e.date >= from && e.date <= to);
  const sessions = data.workSessions.filter(
    (w) =>
      !programId ||
      data.projects.find((p) => p.id === w.projectId)?.programId === programId,
  );
  const invested =
    entries
      .filter(
        (e) =>
          s.activities.find((a) => a.id === e.activityId)?.legacyId !== "sleep",
      )
      .reduce((n, e) => n + e.minutes, 0) +
    sessions.reduce((n, w) => n + w.minutes, 0);
  const goals = data.goals.filter(
      (g) => !programId || g.programId === programId,
    ),
    projects = data.projects.filter(
      (p) => !programId || p.programId === programId,
    );
  const top = s.activities
    .map((a) => ({
      a,
      days: new Set(
        entries
          .filter(
            (e) => e.activityId === a.id && (e.value > 0 || e.minutes > 0),
          )
          .map((e) => e.date),
      ).size,
    }))
    .filter((x) => x.days)
    .sort((a, b) => b.days - a.days)
    .slice(0, 3);
  return (
    <div className="growth-period-summary">
      <div className="summary-grid four">
        <Stat
          label="Core consistency"
          value={
            scores.length
              ? `${Math.round(scores.reduce((n, d) => n + d.minimumPct, 0) / scores.length)}%`
              : "—"
          }
        />
        <Stat
          label="Targets"
          value={
            scores.length
              ? `${Math.round(scores.reduce((n, d) => n + d.targetPct, 0) / scores.length)}%`
              : "—"
          }
        />
        <Stat label="Time invested" value={`${(invested / 60).toFixed(1)}h`} />
        <Stat
          label="Bonus activity days"
          value={days.reduce((n, d) => n + calculateScores(s, d, now).bonus, 0)}
        />
      </div>
      <p className="small-muted">
        Most consistent:{" "}
        {top.map((x) => `${x.a.name} (${x.days} days)`).join(" · ") ||
          "No activity recorded yet"}
      </p>
      {goals.map((g) => {
        const p = calculateGoalPace(
          g,
          g.startingValue + (data.goalTotals[g.id] ?? 0),
          to,
        );
        return (
          <p className="small-muted" key={g.id}>
            {g.name}: {p.current} / {g.target} {g.unit} ·{" "}
            {Math.round(p.percent)}%
          </p>
        );
      })}
      {projects.map((p) => {
        const items = data.projectItems.filter((i) => i.projectId === p.id);
        return (
          <p className="small-muted" key={p.id}>
            {p.name}: {items.filter((i) => i.completed).length}/{items.length}{" "}
            milestones & tasks completed · {p.status}
          </p>
        );
      })}
      <p className="small-muted">
        Activity statistics cover {from}–{to}. Project completion reflects its
        latest saved state.
      </p>
    </div>
  );
}
