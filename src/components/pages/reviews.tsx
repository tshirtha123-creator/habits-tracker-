"use client";
import { TOTAL_DAYS } from "@/config/challenge";

import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { useTracker } from "../provider";
import { HABITS } from "@/config/habits";
import {
  addDays,
  challengeDay,
  datesBetween,
  formatDate,
  today,
  weekBounds,
} from "@/lib/dates";
import { activeHabits, scoreDay } from "@/lib/scoring";
import { aggregate } from "@/lib/analytics";
import { BonusSummary } from "../bonus-summary";
import { Panel, Stat } from "../primitives";
import type { Review } from "@/lib/types";
import { habitValue, ruleFor } from "@/lib/scoring";

export function ReviewsView() {
  const { state } = useTracker();
  const first = weekBounds(
      state.settings.startDate,
      state.settings.weekStart,
    ).start,
    last = addDays(state.settings.startDate, TOTAL_DAYS - 1),
    weeks = Math.ceil(datesBetween(first, last).length / 7);
  const [week, setWeek] = useState(
    Math.max(
      1,
      Math.min(weeks, Math.floor((challengeDay(today(), first) - 1) / 7) + 1),
    ),
  );
  const start = addDays(first, (week - 1) * 7),
    end = addDays(start, 6) > last ? last : addDays(start, 6),
    stats = aggregate(state, start, today() < end ? today() : end);
  const rankings = HABITS.filter(
    (h) =>
      h.frequency === "daily" &&
      datesBetween(start, today() < end ? today() : end).some((d) =>
        activeHabits(state, d).some((x) => x.id === h.id),
      ),
  )
    .map((h) => {
      const dates = datesBetween(start, today() < end ? today() : end).filter(
        (d) => activeHabits(state, d).some((x) => x.id === h.id),
      );
      const total = dates.length;
      return {
        name: h.name,
        rate: total
          ? dates.filter((d) => habitConsistencyForDate(state, d, h.id))
              .length / total
          : 0,
      };
    })
    .sort((a, b) => b.rate - a.rate);
  return (
    <>
      <div className="section-toolbar">
        <label>
          Review week{" "}
          <select
            value={week}
            onChange={(e) => setWeek(Number(e.target.value))}
          >
            {Array.from({ length: weeks }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Week {i + 1}
              </option>
            ))}
          </select>
        </label>
        <span className="small-muted">
          {formatDate(start)} — {formatDate(end)}
        </span>
      </div>
      <div className="summary-grid four">
        <Stat
          label="Minimum success"
          value={`${stats.minimum}%`}
          detail={`${stats.minimumDays} minimum days`}
        />
        <Stat
          label="Target success"
          value={`${stats.target}%`}
          detail={`${stats.targetDays} target days`}
        />
        <Stat
          label="Strongest habit"
          value={stats.days ? (rankings[0]?.name ?? "—") : "—"}
        />
        <Stat
          label="Room to improve"
          value={stats.days ? (rankings.at(-1)?.name ?? "—") : "—"}
        />
      </div>
      <div className="content-grid">
        <ReviewForm
          key={week}
          review={
            state.reviews.find((r) => r.week === week) ?? {
              week,
              good: "",
              difficult: "",
              improve: "",
            }
          }
        />
        <div className="stack">
          <Panel title="The week in numbers">
            <div className="review-stats">
              {[
                ["Quran pages", stats.quran],
                ["Istighfar", stats.istighfar.toLocaleString()],
                ["Average sleep", `${stats.sleep.toFixed(1)}h`],
                ["Digital product", `${(stats.product / 60).toFixed(1)}h`],
                ["Sport sessions", stats.sport],
                ["Coursera sessions", stats.coursera],
                ["Web projects", `${(stats.web / 60).toFixed(1)}h`],
              ].map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </Panel>
          <BonusSummary
            start={start}
            end={today() < end ? today() : end}
            title="Extra effort this week"
          />
          <div className="quote-card">
            <Sparkles size={19} />
            <p>
              Keep what works.
              <br />
              Change one thing.
              <br />
              Begin again.
            </p>
            <span>REFLECTION IS PART OF THE WORK</span>
          </div>
        </div>
      </div>
    </>
  );
}

function habitConsistencyForDate(
  state: Parameters<typeof scoreDay>[0],
  date: string,
  id: (typeof HABITS)[number]["id"],
) {
  const h = HABITS.find((h) => h.id === id)!;
  return habitValue(state, date, id) >= ruleFor(state, date, h).minimum;
}

function ReviewForm({ review }: { review: Review }) {
  const { save } = useTracker();
  const [draft, setDraft] = useState(review);
  return (
    <Panel
      title={`Your Week ${review.week} reflection`}
      kicker="A QUIET MOMENT TO CHECK IN"
    >
      <div className="review-form">
        {(
          [
            {
              key: "good",
              title: "What went well?",
              hint: "Notice the small wins. They count.",
            },
            {
              key: "difficult",
              title: "What felt difficult?",
              hint: "Be honest with yourself, without judgment.",
            },
            {
              key: "improve",
              title: "One thing to improve next week",
              hint: "Keep it specific. Keep it manageable.",
            },
          ] as const
        ).map((q) => (
          <label key={q.key}>
            <strong>{q.title}</strong>
            <span>{q.hint}</span>
            <textarea
              value={draft[q.key]}
              maxLength={10000}
              onChange={(e) => setDraft({ ...draft, [q.key]: e.target.value })}
              onBlur={() => {
                void save({ type: "review", ...draft }, (s) => ({
                  ...s,
                  reviews: [
                    ...s.reviews.filter((r) => r.week !== draft.week),
                    draft,
                  ],
                }));
              }}
            />
          </label>
        ))}
        <p className="panel-note">
          <Check size={13} />
          Your reflection saves automatically when you leave a field.
        </p>
      </div>
    </Panel>
  );
}
