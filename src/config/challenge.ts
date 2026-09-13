import type { Settings } from "@/lib/types";
export const TOTAL_DAYS = 60;
// One shared calendar clock keeps browser controls and server validation aligned.
export const CHALLENGE_TIME_ZONE = "Africa/Casablanca";
export const PHASES = [
  {
    id: 1,
    name: "Foundation",
    start: 1,
    end: 14,
    color: "#35d3a0",
    eyebrow: "Build your baseline",
    description:
      "Protect your prayers, rest well, and find your rhythm. Small commitments. Every day.",
    focus: "Spiritual discipline · EPS preparation · Rest",
  },
  {
    id: 2,
    name: "Build",
    start: 15,
    end: 35,
    color: "#9f8bfa",
    eyebrow: "Make room for growth",
    description:
      "Keep the foundation. Add Quran, a steady morning routine, and focused digital product work.",
    focus: "Quran · Digital product · Complete EPS",
  },
  {
    id: 3,
    name: "Performance",
    start: 36,
    end: 60,
    color: "#f2b76c",
    eyebrow: "Turn progress into output",
    description:
      "Move, learn, and produce. Redirect completed EPS study time toward your product launch and real projects.",
    focus: "Sport · Coursera · Web projects · Launch",
  },
] as const;
export const DEFAULT_SETTINGS: Settings = {
  startDate: "2026-09-13",
  privateLabels: true,
  theme: "dark",
  weekStart: 1,
  reminders: false,
  targets: {},
};
export const PRODUCT_MILESTONES = [
  "Idea",
  "Research",
  "Planning",
  "Building",
  "Design",
  "Testing",
  "Marketing",
  "Launch",
];
