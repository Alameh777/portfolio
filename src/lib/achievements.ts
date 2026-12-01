import { create } from "zustand";
import { useEffect } from "react";
import { achievementById, chapters, itemById } from "../content/profile";
import { useGame } from "../store/useGame";
import { APP_IDS } from "../os/apps";

/**
 * Achievements (spec §8): career wins unlock as the visitor reaches them (opening a chapter,
 * inspecting an item), visitor achievements as they explore. Stored in localStorage.
 */
const KEY = "alamehos:achievements";
const APPS_KEY = "alamehos:apps-opened";

function load<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode */
  }
}

type AchState = {
  /** id → unlock time (ms) */
  unlocked: Record<string, number>;
  /** toasts waiting to be shown */
  queue: string[];
  appsOpened: string[];
  unlock: (id: string) => void;
  shiftToast: () => void;
  noteApp: (id: string) => void;
  resetVisitor: () => void;
};

export const useAchievements = create<AchState>()((set, get) => ({
  unlocked: load<Record<string, number>>(KEY, {}),
  queue: [],
  appsOpened: load<string[]>(APPS_KEY, []),
  unlock: (id) => {
    if (!achievementById(id) || get().unlocked[id]) return;
    const unlocked = { ...get().unlocked, [id]: Date.now() };
    save(KEY, unlocked);
    set({ unlocked, queue: [...get().queue, id] });
  },
  shiftToast: () => set({ queue: get().queue.slice(1) }),
  noteApp: (id) => {
    if (get().appsOpened.includes(id)) return;
    const appsOpened = [...get().appsOpened, id];
    save(APPS_KEY, appsOpened);
    set({ appsOpened });
    if (APP_IDS.every((a) => appsOpened.includes(a))) get().unlock("explorer");
  },
  resetVisitor: () => {
    save(KEY, {});
    save(APPS_KEY, []);
    set({ unlocked: {}, appsOpened: [], queue: [] });
  },
}));

export const unlock = (id: string) => useAchievements.getState().unlock(id);

/** Watches the game state and unlocks achievements. Mount once. */
export function useAchievementTriggers() {
  useEffect(() => {
    return useGame.subscribe((s, prev) => {
      const a = useAchievements.getState();
      if (s.chapterId && s.chapterId !== prev.chapterId) {
        chapters.find((c) => c.id === s.chapterId)?.achievementIds.forEach(a.unlock);
      }
      if (s.windows !== prev.windows) s.windows.forEach((w) => a.noteApp(w.id));
      if (s.selectedItem && s.selectedItem !== prev.selectedItem && s.windows.some((w) => w.id === "inventory")) {
        itemById(s.selectedItem)?.achievementIds?.forEach(a.unlock);
      }
      if (s.visitedChapters !== prev.visitedChapters && chapters.every((c) => s.visitedChapters.includes(c.id))) {
        a.unlock("completionist");
      }
    });
  }, []);
}
