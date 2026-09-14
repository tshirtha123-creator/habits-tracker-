import { DEFAULT_SETTINGS, PRODUCT_MILESTONES } from "../src/config/challenge";
import type { AppState } from "../src/lib/types";
export function fixture(): AppState {
  return {
    settings: structuredClone(DEFAULT_SETTINGS),
    logs: [],
    sessions: [],
    reviews: [],
    milestones: PRODUCT_MILESTONES.map((name, i) => ({
      id: i + 1,
      name,
      completed: false,
    })),
    videos: Array.from({ length: 70 }, (_, i) => ({
      id: i + 1,
      number: i < 60 ? i + 1 : i - 59,
      category: i < 60 ? "EPS" : "Science Education",
      title: `Lesson ${i + 1}`,
      completedDate: null,
      notes: "",
    })),
  };
}
