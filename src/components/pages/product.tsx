"use client";
import { Check, Flag } from "lucide-react";
import { useTracker } from "../provider";
import { challengeDay, today } from "@/lib/dates";
import { dayData, ruleFor } from "@/lib/scoring";
import { HABITS } from "@/config/habits";
import { aggregate, streak } from "@/lib/analytics";
import { NumberField } from "../habits";
import { CheckMark, Panel, Progress, Ring, Stat } from "../primitives";
import { Button } from "../ui/button";
import { MetricChart } from "../charts";

export function ProductView() {
  const { state, date, patchDay, save } = useTracker();
  const rule = ruleFor(
    state,
    date,
    HABITS.find((h) => h.id === "product")!,
  );
  const data = dayData(state, date),
    total = aggregate(state, state.settings.startDate, today()),
    progress = (state.milestones.filter((m) => m.completed).length / 8) * 100,
    active = challengeDay(date, state.settings.startDate) >= 15,
    days = Math.max(
      0,
      Math.min(46, challengeDay(today(), state.settings.startDate) - 14),
    );
  return (
    <div className="content-grid">
      <div className="stack">
        <Panel
          title="Your digital product"
          kicker="THE GOAL IS TO LAUNCH"
          className="product-hero"
        >
          <span className="badge purple-badge">
            {state.milestones.find((m) => m.name === "Launch")?.completed
              ? "LAUNCHED"
              : "IN PROGRESS"}
          </span>
          <h2>
            Build with intention.
            <br />
            Ship something real.
          </h2>
          <p>
            From the first idea to the first customer. Make focused time for the
            work that moves your product forward.
          </p>
          <div className="product-progress">
            <Ring size={108} value={progress} color="#a28bfa" />
            <div>
              <strong>
                {state.milestones.find((m) => !m.completed)?.name ?? "Launched"}
              </strong>
              <span>Current milestone</span>
              <small>
                {state.milestones.filter((m) => m.completed).length} of 8
                milestones completed
              </small>
            </div>
          </div>
        </Panel>
        <Panel title="The path to launch" kicker="PROJECT MILESTONES">
          <div className="product-milestones">
            {state.milestones.map((m, i) => (
              <button
                disabled={
                  challengeDay(today(), state.settings.startDate) < 15 ||
                  challengeDay(today(), state.settings.startDate) > 60
                }
                key={m.id}
                className={m.completed ? "complete" : ""}
                onClick={() =>
                  save(
                    { type: "milestone", id: m.id, completed: !m.completed },
                    (s) => ({
                      ...s,
                      milestones: s.milestones.map((x) =>
                        x.id === m.id ? { ...x, completed: !x.completed } : x,
                      ),
                    }),
                  )
                }
              >
                <span className="milestone-number">
                  {m.completed ? (
                    <Check size={17} />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <strong>{m.name}</strong>
                <CheckMark checked={m.completed} />
              </button>
            ))}
          </div>
        </Panel>
        <MetricChart
          kind="product"
          title="Focused hours over the journey"
          color="#a28bfa"
        />
      </div>
      <div className="stack">
        <Panel title="Make time to build" kicker="TODAY’S FOCUS">
          <Stat
            label="Time invested today"
            value={`${Math.floor(data.product / 60)}h ${data.product % 60}m`}
            detail={`${rule.minimum / 60}h minimum · ${rule.target / 60}h target · ${rule.maximum === null ? "Open maximum" : `${rule.maximum / 60}h maximum`}`}
          />
          <Progress
            value={(data.product / rule.target) * 100}
            color="#a28bfa"
          />
          <div className="counter-controls">
            <NumberField
              label="Product minutes"
              value={data.product}
              max={1440}
              disabled={!active || date > today()}
              onCommit={(product) =>
                patchDay(date, { product: Math.round(product) })
              }
            />
            <span>minutes</span>
          </div>
          <div className="quick-options">
            {[30, 60, 90, 120, 150, 180].map((m) => (
              <Button
                key={m}
                variant="outline"
                size="sm"
                disabled={!active || date > today()}
                onClick={() => patchDay(date, { product: m })}
              >
                {m / 60}h
              </Button>
            ))}
          </div>
          {!active && (
            <p className="panel-note">
              Your digital product routine begins in Phase 2.
            </p>
          )}
        </Panel>
        <Panel title="Time well invested">
          <div className="summary-grid two">
            <Stat
              label="Total hours"
              value={`${(total.product / 60).toFixed(1)}h`}
            />
            <Stat
              label="Average per active day"
              value={`${days ? (total.product / 60 / days).toFixed(1) : 0}h`}
            />
            <Stat
              label="Current streak"
              value={`${streak(state, "product", today()).current} days`}
            />
            <Stat
              label="Best streak"
              value={`${streak(state, "product", today()).longest} days`}
            />
          </div>
        </Panel>
        <div className="quote-card">
          <Flag size={20} />
          <p>
            Phase 3 is for launching.
            <br />
            Progress is a product in the world.
          </p>
          <span>BUILD → TEST → LAUNCH</span>
        </div>
      </div>
    </div>
  );
}
