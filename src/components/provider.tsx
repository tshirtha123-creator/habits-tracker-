"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { AppState, DayData } from "@/lib/types";
import { emptyDay } from "@/lib/scoring";
import { HABITS } from "@/config/habits";
import { addDays, today } from "@/lib/dates";
import { ArrowRight, LoaderCircle, ShieldCheck, RefreshCw } from "lucide-react";
import { Button } from "./ui/button";
type Store = {
  state: AppState;
  date: string;
  setDate: (date: string) => void;
  save: (
    action: unknown,
    optimistic?: (state: AppState) => AppState,
  ) => Promise<boolean>;
  patchDay: (date: string, patch: Partial<DayData>) => void;
  saving: boolean;
  notice: string;
  error: string;
};
const Context = createContext<Store | null>(null);
export function useTracker() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("Tracker provider missing");
  return ctx;
}
export function TrackerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState | null>(null),
    [auth, setAuth] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [saving, setSaving] = useState(false),
    [date, setDate] = useState(today()),
    [asOf, setAsOf] = useState(today());
  const queue = useRef<Promise<unknown>>(Promise.resolve()),
    pending = useRef(0),
    revision = useRef(0),
    initialized = useRef(false);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      if (response.status === 401) {
        setAuth(true);
        return;
      }
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setState(body);
      setAuth(false);
      setError("");
      const end = addDays(body.settings.startDate, 59);
      if (!initialized.current) {
        const now = today();
        setDate(
          now < body.settings.startDate
            ? body.settings.startDate
            : now > end
              ? end
              : now,
        );
        initialized.current = true;
      } else {
        setDate((selected) =>
          selected < body.settings.startDate
            ? body.settings.startDate
            : selected > end
              ? end
              : selected,
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection failed");
    }
  }, []);
  // Initial hydration loads external server state; the setters run after fetch resolves.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (state) document.documentElement.dataset.theme = state.settings.theme;
  }, [state]);
  useEffect(() => {
    const timer = setInterval(() => {
      const now = today();
      if (now !== asOf) {
        setAsOf(now);
        setDate((selected) => (selected === asOf ? now : selected));
        void refresh();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [asOf, refresh]);
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (pending.current) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, []);
  const save = useCallback(
    (
      action: unknown,
      optimistic?: (state: AppState) => AppState,
    ): Promise<boolean> => {
      pending.current++;
      revision.current++;
      const requestRevision = revision.current;
      setSaving(true);
      setError("");
      setNotice("");
      if (optimistic) setState((s) => (s ? optimistic(s) : s));
      const work = queue.current
        .catch(() => {})
        .then(async () => {
          let ok = false;
          try {
            const response = await fetch("/api/track", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(action),
            });
            const body = await response.json();
            if (!response.ok) throw new Error(body.error);
            ok = true;
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Could not save. Please retry.",
            );
          } finally {
            pending.current--;
            if (!pending.current) {
              try {
                const response = await fetch("/api/state", {
                  cache: "no-store",
                });
                if (response.ok) {
                  const body = await response.json();
                  if (revision.current === requestRevision) {
                    setState(body);
                    const end = addDays(body.settings.startDate, 59);
                    setDate((selected) =>
                      selected < body.settings.startDate
                        ? body.settings.startDate
                        : selected > end
                          ? end
                          : selected,
                    );
                  }
                } else if (response.status === 401) setAuth(true);
              } catch {
                setError(
                  "Connection lost. Refresh to check your latest saved progress.",
                );
              }
              if (!pending.current) {
                setSaving(false);
                if (ok) setNotice("All changes saved");
              }
            }
          }
          return ok;
        });
      queue.current = work;
      return work;
    },
    [],
  );
  const patchDay = useCallback(
    (day: string, patch: Partial<DayData>) => {
      void save({ type: "day", date: day, patch }, (s) => {
        const existing = s.logs.find((l) => l.date === day);
        const log = existing
          ? { ...existing, data: { ...existing.data, ...patch } }
          : {
              date: day,
              data: { ...emptyDay(), ...patch },
              rules: Object.fromEntries(
                HABITS.map((h) => [
                  h.id,
                  s.settings.targets[h.id] ?? {
                    minimum: h.minimum,
                    target: h.target,
                    maximum: h.maximum,
                  },
                ]),
              ),
            };
        return { ...s, logs: [...s.logs.filter((l) => l.date !== day), log] };
      });
    },
    [save],
  );
  if (auth) return <Login onSuccess={refresh} />;
  if (!state)
    return (
      <div className="boot">
        <div className="brand-symbol">
          s<span>·</span>
        </div>
        <h1>Your next chapter.</h1>
        {error ? (
          <>
            <p className="error-text">{error}</p>
            <Button onClick={refresh}>
              <RefreshCw size={16} />
              Retry connection
            </Button>
          </>
        ) : (
          <>
            <p>Preparing your personal workspace</p>
            <div className="skeleton" />
            <LoaderCircle className="spin" size={20} />
          </>
        )}
      </div>
    );
  return (
    <Context.Provider
      value={{ state, date, setDate, save, patchDay, saving, notice, error }}
    >
      {children}
    </Context.Provider>
  );
}
function Login({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="login-screen">
      <div className="login-art">
        <div className="brand">
          <div className="brand-symbol">
            s<span>·</span>
          </div>
          sixty<span className="brand-dot">/</span>
        </div>
        <div>
          <span className="eyebrow">60 DAYS. ONE COMMITMENT.</span>
          <h1>
            Small steps.
            <br />A different you.
          </h1>
          <p>
            A personal space for intention, discipline,
            <br />
            and the things that matter.
          </p>
          <div className="login-phases">
            <span>01 · Foundation</span>
            <span>02 · Build</span>
            <span>03 · Performance</span>
          </div>
        </div>
        <small>Consistency over perfection. Always.</small>
      </div>
      <div className="login-form">
        <div className="icon-tile emerald">
          <ShieldCheck size={24} />
        </div>
        <h2>Welcome to your space.</h2>
        <p>Your journey stays personal. Sign in to continue.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              const response = await fetch("/api/auth", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password }),
              });
              const data = await response.json();
              if (!response.ok) throw new Error(data.error);
              onSuccess();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Unable to sign in");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label htmlFor="password">Workspace password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="Enter your password"
          />
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <Button disabled={busy} type="submit">
            {busy ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <>
                Enter workspace
                <ArrowRight size={17} />
              </>
            )}
          </Button>
        </form>
        <small>Personal access is configured in your local environment.</small>
      </div>
    </main>
  );
}
