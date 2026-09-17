"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useGrowth } from "./provider";
import { useTracker } from "../provider";
import { Panel, Stat } from "../primitives";
import { Button } from "../ui/button";
import { Editor, Fields, str, nullable } from "./forms";
import { datesBetween, difference, weekBounds } from "@/lib/dates";
import {
  calculateScores,
  calculateStreak,
  evaluateActivity,
  entryValue,
} from "@/lib/growth/runtime";
import { withLegacy } from "@/lib/growth/legacy";
import type { GrowthState, GrowthReview } from "@/lib/growth/types";
import { PeriodSummary } from "./summary";
export function RangeReport({
  calendar = false,
  history = false,
}: {
  calendar?: boolean;
  history?: boolean;
}) {
  const { data, now } = useGrowth();
  const { state: old, setDate } = useTracker();
  const [initial] = useState(() => {
    const q = new URLSearchParams(
      typeof window === "undefined" ? "" : window.location.search,
    );
    const p = data.programs.find((p) => p.id === q.get("program"));
    return {
      activity: q.get("activity") ?? "",
      program: q.get("program") ?? "",
      from: p?.startDate ?? now.slice(0, 7) + "-01",
      to: p?.endDate && p.endDate < now ? p.endDate : now,
    };
  });
  const [from, setFrom] = useState(initial.from),
    [to, setTo] = useState(initial.to),
    [report, setReport] = useState<GrowthState | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [activity, setActivity] = useState(initial.activity),
    [program, setProgram] = useState(initial.program),
    [category, setCategory] = useState(""),
    [day, setDay] = useState(now),
    [page, setPage] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/growth?from=${from}&to=${to}`, {
          signal: controller.signal,
        });
        const b = await r.json();
        if (!r.ok) throw Error(b.error);
        setReport(withLegacy(b, old));
        setError("");
        setPage(0);
      } catch (e) {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Unable to load");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    if (from && to) void load();
    return () => controller.abort();
  }, [from, to, old]);
  const s = report ?? data;
  const filtered = {
    ...s,
    activities: s.activities.filter(
      (a) =>
        (!activity || a.id === activity) &&
        (!category || a.categoryId === category) &&
        (!program ||
          s.rules.some(
            (r) => r.activityId === a.id && r.programId === program,
          )),
    ),
    rules: s.rules.filter((r) => !program || r.programId === program),
    entries: s.entries.filter(
      (e) => (!program || e.rule?.programId === program) && e.date <= to,
    ),
  };
  const days =
    from <= to && difference(to, from) <= 366 ? datesBetween(from, to) : [];
  const scores = days
    .filter((d) => d <= now)
    .map((d) => calculateScores(filtered, d, now))
    .filter((x) => x.total);
  const min = scores.length
    ? Math.round(scores.reduce((n, x) => n + x.minimumPct, 0) / scores.length)
    : 0;
  const target = scores.length
    ? Math.round(scores.reduce((n, x) => n + x.targetPct, 0) / scores.length)
    : 0;
  const entries = filtered.entries
    .filter((e) => e.date >= from)
    .filter((e) => filtered.activities.some((a) => a.id === e.activityId))
    .toSorted((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <div>
          <span className="eyebrow">PROGRESS</span>
          <h2>{calendar ? "Calendar" : history ? "History" : "Analytics"}</h2>
          <p className="small-muted">
            Every chapter belongs here. Choose any period of up to one year.
          </p>
        </div>
        <Link className="text-link" href="/challenge-analytics">
          Original challenge report →
        </Link>
      </div>
      <Panel>
        <div className="growth-fields">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Until
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <label>
            Activity
            <select
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
            >
              <option value="">All activities</option>
              {data.activities.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name}
                  {a.archivedOn ? " (archived)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Program
            <select
              value={program}
              onChange={(e) => setProgram(e.target.value)}
            >
              <option value="">All programs</option>
              {data.programs.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Life area
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All life areas</option>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="growth-actions">
          {["Day", "Week", "Month", "Year"].map((p) => (
            <Button
              size="sm"
              variant="ghost"
              key={p}
              onClick={() => {
                setTo(now);
                setFrom(
                  p === "Day"
                    ? now
                    : p === "Week"
                      ? weekBounds(now, data.preferences.weekStart).start
                      : p === "Month"
                        ? now.slice(0, 7) + "-01"
                        : now.slice(0, 4) + "-01-01",
                );
              }}
            >
              {p}
            </Button>
          ))}
        </div>
      </Panel>
      {loading && <p role="status">Loading this period…</p>}
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      <section className="summary-grid four">
        <Stat
          label="Core consistency"
          value={`${min}%`}
          detail={`${scores.length} days with requirements`}
        />
        <Stat label="Target consistency" value={`${target}%`} />
        <Stat
          label="Recorded activity time"
          value={`${(entries.reduce((n, e) => n + e.minutes, 0) / 60).toFixed(1)}h`}
        />
        <Stat
          label="Extra effort"
          value={days.reduce(
            (n, d) => n + calculateScores(filtered, d, now).bonus,
            0,
          )}
          detail="Optional and early activity days"
        />
      </section>
      {calendar && (
        <>
          <div className="growth-calendar">
            {days.map((d) => {
              const score = calculateScores(filtered, d, now);
              return (
                <button
                  key={d}
                  onClick={() => setDay(d)}
                  className={day === d ? "selected" : ""}
                >
                  <strong>{d.slice(8)}</strong>
                  <small>{d.slice(0, 7)}</small>
                  <span>{score.total ? `${score.minimumPct}%` : "—"}</span>
                  {score.bonus > 0 && <small>+{score.bonus} extra</small>}
                </button>
              );
            })}
          </div>
          <Panel
            title={day}
            action={
              <Link
                href="/today"
                className="text-link"
                onClick={() => setDate(day)}
              >
                Open full day →
              </Link>
            }
          >
            <p className="small-muted">
              {s.programs
                .filter(
                  (p) => day >= p.startDate && (!p.endDate || day <= p.endDate),
                )
                .map((p) => p.name)
                .join(" · ")}{" "}
              ·{" "}
              {s.phases
                .filter((p) => day >= p.startDate && day <= p.endDate)
                .map((p) => p.name)
                .join(" · ")}
            </p>
            {filtered.activities.map((a) => {
              const e = evaluateActivity(filtered, a, day, now);
              return e.canLog ||
                entries.some((x) => x.activityId === a.id && x.date === day) ? (
                <div className="growth-list-row" key={a.id}>
                  <strong>{a.name}</strong>
                  <span>
                    {e.value} {a.unit} · {e.status}
                  </span>
                  <small>
                    {e.displayLabel} · minimum {e.rule?.minimum} / target{" "}
                    {e.rule?.target}
                  </small>
                </div>
              ) : null;
            })}
          </Panel>
        </>
      )}
      {!calendar && (
        <Panel title="Activity totals & consistency">
          <div className="growth-metrics">
            {filtered.activities.map((a) => {
              const own = entries.filter((e) => e.activityId === a.id);
              const total = own.reduce(
                  (n, e) => n + (e.rule ? entryValue(a, e, e.rule) : e.value),
                  0,
                ),
                streak = calculateStreak(filtered, a, from, to);
              return (
                <div key={a.id} className="growth-list-row">
                  <strong>
                    {a.icon} {a.name}
                  </strong>
                  <span>
                    {Number(total.toFixed(2))} {a.unit}
                  </span>
                  <small>
                    {own.length} entries · {streak.current} current /{" "}
                    {streak.longest} best streak in period
                  </small>
                </div>
              );
            })}
          </div>
        </Panel>
      )}
      <Panel title="Entries" kicker="HISTORICAL VALUES & RULES">
        {entries.slice(page * 50, page * 50 + 50).map((e) => (
          <div key={e.id} className="growth-list-row">
            <strong>
              {e.date} ·{" "}
              {data.activities.find((a) => a.id === e.activityId)?.name}
            </strong>
            <span>
              {e.time ||
                e.checked.join(", ") ||
                `${e.minutes || e.value} ${e.minutes ? "minutes" : (data.activities.find((a) => a.id === e.activityId)?.unit ?? "")}`}
            </span>
            <small>{e.notes}</small>
            <small>
              Original minimum {e.rule?.minimum ?? "—"} · target{" "}
              {e.rule?.target ?? "—"}
            </small>
          </div>
        ))}
        {!entries.length && (
          <p className="small-muted">No entries in this period.</p>
        )}
        <div className="growth-actions">
          <Button
            size="sm"
            variant="outline"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="small-muted">
            {page + 1} / {Math.max(1, Math.ceil(entries.length / 50))}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={(page + 1) * 50 >= entries.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </Panel>
    </div>
  );
}
export function Reviews() {
  const { data, now, save } = useGrowth();
  const [edit, setEdit] = useState<GrowthReview | true | null>(null);
  const weekly = weekBounds(now, data.preferences.weekStart);
  const [period, setPeriod] = useState({
    from: weekly.start,
    to: weekly.end,
    programId: "",
  });
  return (
    <div className="stack">
      <div className="growth-toolbar">
        <div>
          <span className="eyebrow">REFLECT</span>
          <h2>Reviews</h2>
          <p className="small-muted">
            Notice what helped. Choose one thing to carry forward.
          </p>
        </div>
        <Button
          onClick={() => {
            setPeriod({ from: weekly.start, to: weekly.end, programId: "" });
            setEdit(true);
          }}
        >
          + New review
        </Button>
      </div>
      <Link href="/challenge-reviews" className="text-link">
        Original weekly reflections →
      </Link>
      {edit && (
        <Editor
          title="Reflection"
          onChange={(f) =>
            setPeriod({
              from: str(f, "startDate"),
              to: str(f, "endDate"),
              programId: str(f, "programId"),
            })
          }
          onClose={() => setEdit(null)}
          onSubmit={(f) =>
            save({
              type: "review",
              value: {
                id: edit === true ? crypto.randomUUID() : edit.id,
                kind: str(f, "kind"),
                startDate: str(f, "startDate"),
                endDate: str(f, "endDate"),
                programId: nullable(f, "programId"),
                good: str(f, "good"),
                difficult: str(f, "difficult"),
                learned: str(f, "learned"),
                improve: str(f, "improve"),
                priority: str(f, "priority"),
              },
            })
          }
        >
          <Fields
            fields={[
              {
                key: "kind",
                label: "Review period",
                type: "select",
                options: ["weekly", "monthly", "program"].map((value) => ({
                  value,
                  label: value,
                })),
              },
              { key: "startDate", label: "From", type: "date", required: true },
              { key: "endDate", label: "Until", type: "date", required: true },
              {
                key: "programId",
                label: "Program",
                type: "select",
                options: [
                  { value: "", label: "All life areas" },
                  ...data.programs.map((p) => ({ value: p.id, label: p.name })),
                ],
              },
              { key: "good", label: "What went well?", type: "textarea" },
              {
                key: "difficult",
                label: "What was difficult?",
                type: "textarea",
              },
              { key: "learned", label: "What did I learn?", type: "textarea" },
              {
                key: "improve",
                label: "What should improve?",
                type: "textarea",
              },
              {
                key: "priority",
                label: "Main priority for next period",
                type: "textarea",
              },
            ]}
            values={
              edit === true
                ? {
                    kind: "weekly",
                    startDate: weekly.start,
                    endDate: weekly.end,
                  }
                : edit
            }
          />
          <Link href="/analytics" target="_blank" className="text-link">
            Open numerical summary →
          </Link>
          <PeriodSummary {...period} />
        </Editor>
      )}
      <div className="growth-cards">
        {data.reviews.map((r) => (
          <Panel
            key={r.id}
            title={`${r.kind} review`}
            kicker={`${r.startDate} → ${r.endDate}`}
          >
            <p>{r.good}</p>
            <p className="small-muted">Learned: {r.learned}</p>
            <p className="small-muted">Next priority: {r.priority}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPeriod({
                  from: r.startDate,
                  to: r.endDate,
                  programId: r.programId ?? "",
                });
                setEdit(r);
              }}
            >
              Open / edit
            </Button>
          </Panel>
        ))}
      </div>
      <Panel title="Your period at a glance">
        <PeriodSummary from={weekly.start} to={weekly.end} />
        <p className="small-muted">
          Use Analytics to review core consistency, activity totals, time
          invested, and bonus effort before writing your reflection. Older
          reviews are available when you select their date in the header.
        </p>
        <Link className="text-link" href="/analytics">
          Explore period summary →
        </Link>
      </Panel>
    </div>
  );
}
