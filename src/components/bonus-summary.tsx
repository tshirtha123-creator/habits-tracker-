"use client";
import { Sparkles } from "lucide-react";
import { getBonusActivitySummary } from "@/lib/scoring";
import { useTracker } from "./provider";
import { Panel } from "./primitives";

export function BonusSummary({
  start,
  end = start,
  title = "Extra effort",
  hideEmpty = false,
}: {
  start: string;
  end?: string;
  title?: string;
  hideEmpty?: boolean;
}) {
  const { state } = useTracker();
  const bonus = getBonusActivitySummary(state, start, end);
  if (hideEmpty && !bonus.activities) return null;
  return (
    <Panel
      title={title}
      kicker="SEPARATE FROM CORE PROGRESS"
      className="bonus-summary"
      action={<Sparkles size={16} />}
    >
      {bonus.activities ? (
        <>
          <p>
            <strong>
              {bonus.activities}{" "}
              {bonus.activities === 1 ? "activity" : "activities"}
            </strong>
            {bonus.minutes > 0 && (
              <span className="small-muted">
                {" "}
                · {Math.floor(bonus.minutes / 60)}h {bonus.minutes % 60}m logged
              </span>
            )}
          </p>
          <div className="review-stats">
            {bonus.byHabit.map((item) => (
              <div key={item.habit.id}>
                <span>{item.habit.name}</span>
                <strong>
                  {start === end
                    ? bonus.entries.find((e) => e.habit.id === item.habit.id)
                        ?.detail
                    : `${item.value} ${item.habit.unit}`}
                </strong>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="panel-note">
          No bonus work recorded. Core goals are enough.
        </p>
      )}
    </Panel>
  );
}
