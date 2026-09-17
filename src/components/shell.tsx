"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Code2,
  Copy as CopyIcon,
  Compass,
  Download,
  Flag,
  GraduationCap,
  LayoutDashboard,
  Layers,
  LoaderCircle,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  Wifi,
} from "lucide-react";
import { useState } from "react";
import { useTracker } from "./provider";
import { addDays, challengeStatus, formatDate, today } from "@/lib/dates";
import { Button } from "./ui/button";
import { Progress } from "./primitives";
import { useGrowth } from "./growth/provider";
const links = [
  ["/", "Overview", LayoutDashboard],
  ["/today", "Daily check-in", CheckSquare],
  ["/calendar", "Calendar", CalendarDays],
  ["/programs", "Programs", Flag],
  ["/goals", "Goals", Compass],
  ["/projects", "Projects", Code2],
  ["/analytics", "Analytics", BarChart3],
  ["/reviews", "Reviews", Compass],
  ["/history", "History", CalendarDays],
  ["/manage", "Activity library", Layers],
  ["/life-areas", "Life areas", Compass],
  ["/templates", "Templates", CopyIcon],
  ["/challenge", "Original challenge", Flag],
  ["/eps", "EPS preparation", GraduationCap],
  ["/product", "Digital product", Layers],
  ["/phases", "The three phases", Flag],
  ["/settings", "Settings", Settings],
] as const;
export function Shell({ children }: { children: React.ReactNode }) {
  const { state, date, setDate, saving, notice, error } = useTracker();
  const { now, data: growth, busy } = useGrowth();
  const pathname = usePathname(),
    router = useRouter();
  const [mobile, setMobile] = useState(false),
    [notifications, setNotifications] = useState(false);
  const challenge = challengeStatus(today(), state.settings.startDate);
  const phase = challenge.phase;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <Link href="/" className="brand">
          <span className="brand-symbol">
            s<span>·</span>
          </span>
          growth<span className="brand-dot">/</span>
        </Link>
        <div className="workspace">
          <div className="workspace-avatar">P</div>
          <div>
            <strong>Personal workspace</strong>
            <small>Your next chapter</small>
          </div>
          <ChevronsUpDown size={14} />
        </div>
        <span className="nav-label">YOUR WORKSPACE</span>
        <nav>
          {links.map(([href, label, Icon], i) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMobile(false)}
              className={`${pathname === href ? "active" : ""} ${i === 3 || i === 6 || i === 9 ? "nav-divider" : ""}`}
            >
              <Icon size={18} strokeWidth={1.7} />
              <span>{label}</span>
              {href === "/today" && <span className="nav-dot" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="intention">
            <Sparkles size={17} />
            <strong>Consistency, not perfection.</strong>
            <p>
              Your minimum is a promise.
              <br />
              Your maximum is a bonus.
            </p>
          </div>
          <div className="user">
            <div className="user-avatar">Y</div>
            <div>
              <strong>Your personal journey</strong>
              <small>
                <span />
                Connected to Neon
              </small>
            </div>
            <button
              className="icon-button"
              aria-label="Sign out"
              onClick={async () => {
                await fetch("/api/auth", { method: "DELETE" });
                window.location.reload();
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main-wrap">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobile(!mobile)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>
              {links.find((l) => l[0] === pathname)?.[1] ?? "Overview"}
            </strong>
          </div>
          <div className="topbar-actions">
            <span className="save-state" aria-live="polite">
              {saving || busy ? (
                <>
                  <LoaderCircle size={13} className="spin" />
                  Saving…
                </>
              ) : error ? (
                <span className="error-text">Save needs attention</span>
              ) : (
                <>
                  <Check size={13} />
                  {notice || "All changes saved"}
                </>
              )}
            </span>
            <div className="notification-wrap">
              <button
                className="icon-button"
                aria-label="Notifications"
                onClick={() => setNotifications(!notifications)}
              >
                <Bell size={18} />
                <span className="notification-dot" />
              </button>
              {notifications && (
                <div className="notification-popover">
                  <strong>Your next step</strong>
                  <p>
                    {challenge.status === "upcoming"
                      ? `Your challenge begins ${formatDate(state.settings.startDate)}. Take a moment to prepare your space.`
                      : challenge.status === "completed"
                        ? "Your 60 days are complete. Visit Analytics to reflect on your journey."
                        : "Protect the foundation first: prayers, Istighfar, self-control, and restful sleep."}
                  </p>
                  <small>
                    Daily guidance · No pressure to exceed your targets
                  </small>
                </div>
              )}
            </div>
            <span className="top-avatar">Y</span>
          </div>
        </header>
        <main className="main">
          <div className="page-heading">
            <div>
              <div className="eyebrow page-eyebrow">
                <span className="live-dot" />
                PERSONAL GROWTH OS
              </div>
              <h1>
                {pathname === "/"
                  ? "A little better, every day."
                  : pathname === "/today"
                    ? "Show up for yourself."
                    : pathname === "/calendar"
                      ? "Your journey, day by day."
                      : pathname === "/eps"
                        ? "One lesson closer."
                        : pathname === "/product"
                          ? "From idea to launched."
                          : pathname === "/projects"
                            ? "Learn. Move. Make."
                            : pathname === "/analytics"
                              ? "See how far you’ve come."
                              : pathname === "/phases"
                                ? "A plan that grows with you."
                                : pathname === "/reviews"
                                  ? "Pause. Reflect. Move forward."
                                  : "Make this space yours."}
              </h1>
              <p>
                {pathname === "/"
                  ? "Build the foundation. Trust the process. Make room for your next chapter."
                  : pathname === "/today"
                    ? "Protect your minimums. Everything beyond them is a bonus."
                    : "Intentional progress, at a sustainable pace."}
              </p>
            </div>
            <div className="heading-actions">
              {pathname === "/" ? (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(state, null, 2)], {
                        type: "application/json",
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `sixty-backup-${today()}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download size={15} />
                    Challenge backup
                  </Button>
                  <Button onClick={() => router.push("/today")}>
                    <CheckSquare size={16} />
                    Daily check-in
                    <ChevronRight size={15} />
                  </Button>
                </>
              ) : (
                <div className="date-picker">
                  <button
                    className="icon-button"
                    disabled={date <= state.settings.startDate}
                    aria-label="Previous day"
                    onClick={() => setDate(addDays(date, -1))}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <input
                    type="date"
                    aria-label="Selected date"
                    value={date}
                    min={state.settings.startDate}

                    onChange={(e) => {
                      if (
                        e.target.value >= state.settings.startDate &&
                        e.target.value <= "9999-12-31"
                      )
                        setDate(e.target.value);
                    }}
                  />
                  <button
                    className="icon-button"

                    aria-label="Next day"
                    onClick={() => setDate(addDays(date, 1))}
                  >
                    <ChevronRight size={17} />
                  </button>
                  <button className="text-link" onClick={() => setDate(now)}>
                    Today
                  </button>
                </div>
              )}
            </div>
          </div>
          {growth.preferences.dateFormat === "local" && pathname !== "/" && (
            <p className="small-muted">
              {formatDate(date, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          )}
          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}
          {(pathname.startsWith("/challenge") ||
            ["/eps", "/product", "/phases", "/activities"].includes(
              pathname,
            )) && (
            <section className="challenge-banner">
              <div className="challenge-marker">
                <Flag size={21} />
              </div>
              <div className="challenge-title">
                <strong>
                  {challenge.status === "upcoming"
                    ? addDays(today(), 1) === state.settings.startDate
                      ? "Your journey starts tomorrow"
                      : "Your next chapter is on the horizon"
                    : challenge.status === "completed"
                      ? "60 days. A new foundation."
                      : `Day ${String(challenge.day).padStart(2, "0")} of your next chapter`}
                </strong>
                <span>
                  {formatDate(state.settings.startDate)} —{" "}
                  {formatDate(challenge.end, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                  <i />
                  60 days of intentional progress
                </span>
              </div>
              <div className="challenge-phase">
                <span
                  className="badge"
                  style={{ color: phase?.color ?? "#35d3a0" }}
                >
                  <span />
                  PHASE{" "}
                  {phase?.id ??
                    (challenge.status === "completed" ? 3 : 1)} ·{" "}
                  {phase?.name.toUpperCase() ??
                    (challenge.status === "completed"
                      ? "PERFORMANCE"
                      : "FOUNDATION")}
                </span>
                <small>
                  {challenge.status === "upcoming"
                    ? `Starts ${formatDate(state.settings.startDate)}`
                    : challenge.status === "completed"
                      ? "Challenge completed"
                      : `${challenge.remaining} days remaining`}
                </small>
              </div>
              <div className="challenge-timeline">
                <div>
                  <span>Challenge timeline</span>
                  <strong>
                    {Math.max(0, Math.min(60, challenge.day))}
                    <small> / 60 days</small>
                  </strong>
                </div>
                <Progress value={(challenge.elapsed / 60) * 100} />
                <div className="phase-segments">
                  <span>FOUNDATION</span>
                  <span>BUILD</span>
                  <span>PERFORMANCE</span>
                </div>
              </div>
            </section>
          )}
          {date > today() && pathname !== "/" && (
            <div className="preview-banner">
              <CalendarDays size={15} />
              Previewing date · {formatDate(date)}. Tracking opens on this date.
            </div>
          )}
          {state.settings.reminders && challenge.status === "active" && (
            <div className="preview-banner">
              <Bell size={15} />
              Today’s reminder: start with your foundation minimums. A small,
              consistent day counts.
            </div>
          )}
          {children}
          <footer className="footer">
            <span>
              <ShieldCheck size={13} />A private space for a stronger you.
            </span>
            <span>
              Small steps. Lasting change.<span className="footer-dot">·</span>
              <Wifi size={12} /> Neon connected
            </span>
          </footer>
        </main>
      </div>
      <nav className="bottom-nav">
        {[
          links.find((l) => l[0] === "/today")!,
          links.find((l) => l[0] === "/programs")!,
          links.find((l) => l[0] === "/analytics")!,
          links.find((l) => l[0] === "/manage")!,
        ].map(([href, label, Icon]) => (
          <Link
            className={pathname === href ? "active" : ""}
            href={href}
            key={href}
          >
            <Icon size={20} />
            <span>
              {label === "Daily check-in"
                ? "Today"
                : String(label) === "Calendar"
                  ? "Calendar"
                  : label}
            </span>
          </Link>
        ))}
        <button onClick={() => setMobile(!mobile)}>
          <Menu size={20} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
