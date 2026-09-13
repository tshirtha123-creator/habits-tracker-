"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Dashboard } from "@/components/dashboard";
import {
  AnalyticsView,
  CalendarView,
  EPSView,
  PhasesView,
  ProductView,
  ProjectsView,
  ReviewsView,
  SettingsView,
  TodayView,
} from "@/components/views";
const views: Record<string, React.ComponentType> = {
  "/": Dashboard,
  "/today": TodayView,
  "/calendar": CalendarView,
  "/eps": EPSView,
  "/product": ProductView,
  "/projects": ProjectsView,
  "/analytics": AnalyticsView,
  "/phases": PhasesView,
  "/reviews": ReviewsView,
  "/settings": SettingsView,
};
export default function Page() {
  const pathname = usePathname();
  const View = views[pathname];
  return View ? (
    <View />
  ) : (
    <div className="empty">
      <h2>This page is not part of your journey.</h2>
      <Link href="/">Back to overview</Link>
    </div>
  );
}
