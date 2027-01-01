"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTracker } from "../provider";
import {
  addDays,
  datesBetween,
  formatDate,
  today,
  weekBounds,
} from "@/lib/dates";
import { scoreDay } from "@/lib/scoring";

export function CalendarView() {
  const { state, setDate } = useTracker(),
    router = useRouter();
  const now = today();
  const [month, choose] = useState(
    now.startsWith("2027-") ? Number(now.slice(5, 7)) - 1 : 0,
  );
  const months = Array.from(
    { length: 12 },
    (_, i) => `2027-${String(i + 1).padStart(2, "0")}-01`,
  );
  const weekday = weekBounds("2027-01-01", state.settings.weekStart).start;
  return (
    <>
      <div className="section-toolbar">
        <label>
          Calendar month{" "}
          <select
            value={month}
            onChange={(event) => choose(Number(event.target.value))}
          >
            <option value={-1}>All months</option>
            {months.map((start, i) => (
              <option key={start} value={i}>
                {formatDate(start, { month: "long" })}
              </option>
            ))}
          </select>
        </label>
        <span className="small-muted">January–December 2027</span>
      </div>
      {months.map((start, i) => {
        if (month !== -1 && month !== i) return null;
        const end = addDays(months[i + 1] ?? "2028-01-01", -1);
        const blanks = datesBetween(
          weekBounds(start, state.settings.weekStart).start,
          addDays(start, -1),
        );
        return (
          <section key={start} className="calendar-phase">
            <div className="section-title">
              <div>
                <h2>{formatDate(start, { month: "long", year: "numeric" })}</h2>
              </div>
            </div>
            <div className="calendar-grid year-month">
              {Array.from({ length: 7 }, (_, d) => (
                <small className="calendar-weekday" key={d}>
                  {formatDate(addDays(weekday, d), { weekday: "short" })}
                </small>
              ))}
              {blanks.map((d) => (
                <span key={d} aria-hidden="true" />
              ))}
              {datesBetween(start, end).map((date) => {
                const future = date > now,
                  score = future ? null : scoreDay(state, date);
                return (
                  <button
                    key={date}
                    aria-label={formatDate(date, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                    aria-current={date === now ? "date" : undefined}
                    className={
                      "calendar-day" +
                      (date === now ? " is-today" : future ? " future-day" : "")
                    }
                    onClick={() => {
                      setDate(date);
                      router.push("/today");
                    }}
                  >
                    <strong>{Number(date.slice(8))}</strong>
                    <small>{score ? score.minimumPct + "%" : "Upcoming"}</small>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
