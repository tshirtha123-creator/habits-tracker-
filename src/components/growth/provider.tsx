"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTracker } from "../provider";
import { addDays, dateInTimeZone } from "@/lib/dates";
import { withLegacy } from "@/lib/growth/legacy";
import type { GrowthState } from "@/lib/growth/types";
type ContextValue = {
  data: GrowthState;
  save: (action: unknown) => Promise<boolean>;
  busy: boolean;
  now: string;
  reload: () => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);
export function useGrowth() {
  const c = useContext(Context);
  if (!c) throw Error("Growth provider missing");
  return c;
}
export function GrowthProvider({ children }: { children: React.ReactNode }) {
  const { state, date } = useTracker();
  const [data, setData] = useState<GrowthState | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve()),
    sequence = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++sequence.current;
    try {
      const from = addDays(date, -35),
        to = addDays(date, 7);
      const response = await fetch(`/api/growth?from=${from}&to=${to}`, {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw Error(body.error);
      if (ticket === sequence.current) {
        setData(body);
        setError("");
      }
    } catch (e) {
      if (ticket === sequence.current)
        setError(e instanceof Error ? e.message : "Unable to load");
    }
  }, [date]);
  useEffect(() => {
    // The setters in reload run after the network response resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);
  const save = useCallback(
    (action: unknown): Promise<boolean> => {
      setBusy(true);
      const work = queue.current
        .catch(() => {})
        .then(async () => {
          try {
            const r = await fetch("/api/growth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(action),
            });
            const b = await r.json();
            if (!r.ok) throw Error(b.error);
            await reload();
            return true;
          } catch (e) {
            setError(e instanceof Error ? e.message : "Save failed");
            return false;
          } finally {
            setBusy(false);
          }
        });
      queue.current = work;
      return work;
    },
    [reload],
  );
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (busy) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);
  if (!data)
    return (
      <section className="panel">
        <p role="status">{error || "Loading your workspace…"}</p>
        {error && (
          <button className="btn" onClick={() => void reload()}>
            Retry
          </button>
        )}
      </section>
    );
  return (
    <Context.Provider
      value={{
        data: withLegacy(data, state),
        save,
        busy,
        now: dateInTimeZone(new Date(), data.preferences.timezone),
        reload,
      }}
    >
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button onClick={() => setError("")} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}
      {busy && (
        <div className="growth-saving" role="status">
          Saving…
        </div>
      )}
      {children}
    </Context.Provider>
  );
}
