"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Dashboard } from "@/components/dashboard";
import { GrowthToday } from "@/components/growth/today";
import { ActivityLibrary } from "@/components/growth/activities";
import { Programs, Goals, Projects } from "@/components/growth/planning";
import {
  LifeAreas,
  Templates,
  GrowthPreferences,
} from "@/components/growth/manage";
import { RangeReport, Reviews } from "@/components/growth/progress";
import { useGrowth } from "@/components/growth/provider";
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
  "/": Home,
  "/today": GrowthToday,
  "/calendar": () => <RangeReport calendar />,
  "/challenge": Dashboard,
  "/challenge-today": TodayView,
  "/challenge-calendar": CalendarView,
  "/challenge-analytics": AnalyticsView,
  "/challenge-reviews": ReviewsView,
  "/eps": EPSView,
  "/product": ProductView,
  "/projects": Projects,
  "/activities": ProjectsView,
  "/programs": Programs,
  "/goals": Goals,
  "/manage": ActivityLibrary,
  "/life-areas": LifeAreas,
  "/templates": Templates,
  "/history": () => <RangeReport history />,
  "/analytics": RangeReport,
  "/phases": PhasesView,
  "/reviews": Reviews,
  "/settings": () => (
    <div className="stack">
      <GrowthPreferences />
      <SettingsView />
    </div>
  ),
};
function Home() {
  const { data } = useGrowth();
  return <GrowthToday overview={data.preferences.dashboard === "overview"} />;
}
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
