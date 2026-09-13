"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useTracker } from "../provider";
import { PHASES } from "@/config/challenge";
import { addDays, formatDate, today } from "@/lib/dates";
import { scoreDay } from "@/lib/scoring";
import { Progress } from "../primitives";
import { HabitMatrix } from "../dashboard";

export function CalendarView() {
  const { state, setDate } = useTracker();
  const router = useRouter();
  const [filter, setFilter] = useState(0);
  return (
    <>
      <div className="section-toolbar">
        <div className="segmented">
          {["All 60 days", "Foundation", "Build", "Performance"].map((p, i) => (
            <button
              key={p}
              className={filter === i ? "selected" : ""}
              onClick={() => setFilter(i)}
            >
              {p}
            </button>
          ))}
        </div>
        <span className="small-muted">Select a day to open its check-in</span>
      </div>
      {PHASES.filter((p) => !filter || p.id === filter).map((p) => (
        <section className="calendar-phase" key={p.id}>
          <div className="section-title">
            <div>
              <span className="live-dot" style={{ background: p.color }} />
              <h2>
                Phase {p.id} · {p.name}
              </h2>
              <span>
                Days {p.start}–{p.end}
              </span>
            </div>
            <span>
              {formatDate(addDays(state.settings.startDate, p.start - 1))} —{" "}
              {formatDate(addDays(state.settings.startDate, p.end - 1))}
            </span>
          </div>
          <div className="calendar-grid">
            {Array.from({ length: p.end - p.start + 1 }, (_, i) => {
              const day = p.start + i,
                date = addDays(state.settings.startDate, day - 1),
                score = scoreDay(state, date),
                future = date > today();
              return (
                <button
                  key={day}
                  className={`calendar-day ${date === today() ? "is-today" : ""} ${future ? "future-day" : ""}`}
                  onClick={() => {
                    setDate(date);
                    router.push("/today");
                  }}
                  style={{ "--phase-color": p.color } as React.CSSProperties}
                >
                  <div>
                    <strong>Day {String(day).padStart(2, "0")}</strong>
                    {date === today() ? (
                      <span className="live-dot" />
                    ) : (
                      <ArrowRight size={13} />
                    )}
                  </div>
                  <span>
                    {formatDate(date, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                  <Progress value={score.minimumPct} color={p.color} />
                  <div>
                    <small>{future ? "Not started" : score.status}</small>
                    <strong>{future ? "—" : `${score.minimumPct}%`}</strong>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <HabitMatrix />
    </>
  );
}
