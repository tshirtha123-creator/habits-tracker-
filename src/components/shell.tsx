"use client";
import { TOTAL_DAYS } from "@/config/challenge";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  BarChart3,
  Boxes,
  NotebookPen,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useTracker } from "./provider";
import { challengeStatus, today } from "@/lib/dates";
const links = [
  ["/", "Dashboard", LayoutDashboard],
  ["/today", "Daily check-in", ListChecks],
  ["/calendar", "Calendar", CalendarDays],
  ["/analytics", "Analytics", BarChart3],
  ["/product", "Digital product", Boxes],
  ["/activities", "Activity sessions", ListChecks],
  ["/reviews", "Reviews", NotebookPen],
  ["/settings", "Settings", Settings],
] as const;
export function Shell({ children }: { children: React.ReactNode }) {
  const { state, notice, error, saving } = useTracker();
  const [mobile, setMobile] = useState(false);
  const path = usePathname(),
    status = challengeStatus(today(), state.settings.startDate);
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <Link className="brand" href="/">
          Challenge 60
        </Link>
        <nav aria-label="Main navigation">
          {links.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              className={
                href === path ||
                ((href === "/" || href === "/today") &&
                  path === "/challenge" + (href === "/" ? "" : "-today"))
                  ? "active"
                  : ""
              }
              onClick={() => setMobile(false)}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="icon-button"
            aria-label="Sign out"
            onClick={async () => {
              const r = await fetch("/api/auth", { method: "DELETE" });
              if (r.ok) location.reload();
            }}
          >
            <LogOut size={17} />
          </button>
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
          <button
            className="icon-button"
            aria-expanded={mobile}
            aria-label={mobile ? "Close menu" : "Open menu"}
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X size={18} /> : <Menu size={18} />}
          </button>
          <strong>
            {status.status === "active"
              ? "Day " + status.day + " of " + TOTAL_DAYS
              : "Challenge 60"}
          </strong>
          <small>{saving ? "Saving?" : notice}</small>
        </header>
        <main className="main">
          {error && <p role="alert">{error}</p>}
          {children}
        </main>
      </div>
    </div>
  );
}
