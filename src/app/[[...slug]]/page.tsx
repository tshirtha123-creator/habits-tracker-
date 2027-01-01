"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Dashboard } from "@/components/dashboard";
import {
  TodayView,
  CalendarView,
  AnalyticsView,
  ReviewsView,
  SettingsView,
  ProductView,
  ProjectsView,
} from "@/components/views";
const views = {
  "/": Dashboard,
  "/challenge": Dashboard,
  "/today": TodayView,
  "/challenge-today": TodayView,
  "/calendar": CalendarView,
  "/challenge-calendar": CalendarView,
  "/analytics": AnalyticsView,
  "/challenge-analytics": AnalyticsView,
  "/reviews": ReviewsView,
  "/challenge-reviews": ReviewsView,
  "/activities": ProjectsView,
  "/projects": ProjectsView,
  "/product": ProductView,
  "/settings": SettingsView,
} as Record<string, React.ComponentType>;
export default function Page() {
  const View = views[usePathname()];
  return View ? (
    <View />
  ) : (
    <div className="empty">
      <h2>Page unavailable</h2>
      <Link href="/">Back to Challenge 60</Link>
    </div>
  );
}
