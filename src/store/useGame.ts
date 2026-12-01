import { create } from "zustand";
import { APPS, OS_H, OS_W, TASKBAR_H, type AppId } from "../os/apps";

/**
 * Experience state machine (spec §2)
 *
 *  BOOT ──► TITLE ──(any input)──► ZOOM_IN ──► DESKTOP ◄──► CHAPTER
 *             ▲                                  │
 *             └────────── ZOOM_OUT ◄──(ESC / Log off)
 */
export type Phase = "BOOT" | "TITLE" | "ZOOM_IN" | "DESKTOP" | "CHAPTER" | "ZOOM_OUT";

const TRANSITIONS: Record<Phase, Phase[]> = {
  BOOT: ["TITLE"],
  TITLE: ["ZOOM_IN", "DESKTOP"], // DESKTOP directly = "Continue" / deep link
  ZOOM_IN: ["DESKTOP"],
  DESKTOP: ["CHAPTER", "ZOOM_OUT"],
  CHAPTER: ["DESKTOP", "ZOOM_OUT"],
  ZOOM_OUT: ["TITLE"],
};

/** An open OS window. Position is in monitor-layout px (1280×720 desktop). */
export type Win = { id: AppId; x: number; y: number };

const VISITED_KEY = "alamehos:visited";
const MUTED_KEY = "alamehos:muted";
const CHAPTERS_KEY = "alamehos:chapters";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode etc. */
  }
}

type GameState = {
  phase: Phase;
  /** Open chapter id while in CHAPTER. */
  chapterId: string | null;
  /** Open windows, back to front (last = focused). */
  windows: Win[];
  /** The 3D scene (GLB) is loaded and mounted. */
  sceneReady: boolean;
  /** Visitor has been here before (localStorage): shorter boot + "Continue". */
  returning: boolean;
  /** Has zoomed out at least once this session: title shows "Thanks for playing". */
  hasPlayed: boolean;
  /** Bumped to ask the camera rig to fast-forward the current flight. */
  skipToken: number;
  /** Sound preference (remembered). Audio starts on the first interaction. */
  muted: boolean;
  /** Chapters opened so far (localStorage): the Story Mode map unlocks left to right. */
  visitedChapters: string[];
  /** Cross-links: which inventory item / skill-tree node is selected. */
  selectedItem: string | null;
  selectedSkill: string | null;
  /** Black crossfade over everything (reduced-motion flights). */
  fade: boolean;
  /** The GPU can't keep up even at low resolution: offer the fast 2D page. */
  perfWarning: boolean;
  /** Konami code party mode (spec §11), until this timestamp. */
  partyUntil: number;

  setSceneReady: () => void;
  finishBoot: () => void;
  start: () => void;
  continueToDesktop: () => void;
  finishZoomIn: () => void;
  logOff: () => void;
  finishZoomOut: () => void;

  openApp: (id: AppId) => void;
  closeApp: (id: AppId) => void;
  focusApp: (id: AppId) => void;
  moveApp: (id: AppId, x: number, y: number) => void;

  openChapter: (id: string) => void;
  closeChapter: () => void;

  /** ESC / browser back: chapter → window → desktop → room. */
  back: () => void;
  requestSkip: () => void;
  toggleMuted: () => void;
  selectItem: (id: string | null) => void;
  selectSkill: (skill: string | null) => void;
  /** Open the Inventory on an item / the Skill Tree on a skill (from anywhere in the OS). */
  showItem: (id: string) => void;
  showSkill: (skill: string) => void;
};

/** Cascade new windows from the top-left of the free desktop area (icons sit on the far left). */
function spawnPosition(id: AppId, open: Win[]): { x: number; y: number } {
  const [w, h] = APPS[id].size;
  const n = open.length;
  const x = Math.min(250 + n * 32, OS_W - w - 16);
  const y = Math.min(28 + n * 28, OS_H - TASKBAR_H - h - 12);
  return { x: Math.max(0, x), y: Math.max(0, y) };
}

export const useGame = create<GameState>()((set, get) => {
  /** Guarded transition: ignores anything the table above doesn't allow. */
  const go = (to: Phase, extra: Partial<GameState> = {}) => {
    const from = get().phase;
    if (!TRANSITIONS[from].includes(to)) {
      if (import.meta.env.DEV) console.debug(`[game] ignored ${from} → ${to}`);
      return false;
    }
    set({ phase: to, ...extra });
    return true;
  };

  const inside = () => {
    const p = get().phase;
    return p === "DESKTOP" || p === "CHAPTER";
  };

  return {
    phase: "BOOT",
    chapterId: null,
    windows: [],
    sceneReady: false,
    returning: read(VISITED_KEY) === "1",
    hasPlayed: false,
    skipToken: 0,
    muted: read(MUTED_KEY) === "1", // sound on by default, but nothing plays before the first interaction
    visitedChapters: (() => {
      try {
        const v = JSON.parse(read(CHAPTERS_KEY) ?? "[]");
        return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
      } catch {
        return [];
      }
    })(),
    selectedItem: null,
    selectedSkill: null,
    fade: false,
    perfWarning: false,
    partyUntil: 0,

    setSceneReady: () => set({ sceneReady: true }),
    finishBoot: () => void go("TITLE"),
    start: () => void go("ZOOM_IN"),
    continueToDesktop: () => {
      if (go("DESKTOP")) write(VISITED_KEY, "1");
    },
    finishZoomIn: () => {
      if (go("DESKTOP")) write(VISITED_KEY, "1");
    },
    // Windows stay open during the flight out (the monitor still shows them), then close.
    logOff: () => void go("ZOOM_OUT", { chapterId: null }),
    finishZoomOut: () => void go("TITLE", { hasPlayed: true, windows: [] }),

    openApp: (id) => {
      if (!inside()) return;
      if (get().phase === "CHAPTER") go("DESKTOP", { chapterId: null });
      const { windows } = get();
      const existing = windows.find((w) => w.id === id);
      const rest = windows.filter((w) => w.id !== id);
      set({ windows: [...rest, existing ?? { id, ...spawnPosition(id, windows) }] });
    },
    closeApp: (id) => {
      const { windows, phase } = get();
      if (!windows.some((w) => w.id === id)) return;
      if (id === "story" && phase === "CHAPTER") go("DESKTOP", { chapterId: null });
      set({ windows: windows.filter((w) => w.id !== id) });
    },
    focusApp: (id) => {
      const { windows } = get();
      const w = windows.find((w) => w.id === id);
      if (!w || windows[windows.length - 1] === w) return;
      set({ windows: [...windows.filter((x) => x !== w), w] });
    },
    moveApp: (id, x, y) =>
      set((s) => ({ windows: s.windows.map((w) => (w.id === id ? { ...w, x, y } : w)) })),

    openChapter: (id) => {
      if (!inside()) return;
      // a chapter is a level inside Story Mode, so Story Mode sits underneath it
      if (!get().windows.some((w) => w.id === "story")) get().openApp("story");
      else get().focusApp("story");
      if (get().phase === "CHAPTER") set({ chapterId: id });
      else go("CHAPTER", { chapterId: id });
      const visited = get().visitedChapters;
      if (!visited.includes(id)) {
        const next = [...visited, id];
        write(CHAPTERS_KEY, JSON.stringify(next));
        set({ visitedChapters: next });
      }
    },
    closeChapter: () => void go("DESKTOP", { chapterId: null }),

    back: () => {
      const { phase, windows } = get();
      if (phase === "CHAPTER") get().closeChapter();
      else if (phase === "DESKTOP") {
        if (windows.length) get().closeApp(windows[windows.length - 1].id);
        else get().logOff();
      }
    },
    requestSkip: () => set((s) => ({ skipToken: s.skipToken + 1 })),
    toggleMuted: () => {
      const muted = !get().muted;
      write(MUTED_KEY, muted ? "1" : "0");
      set({ muted });
    },
    selectItem: (id) => set({ selectedItem: id }),
    selectSkill: (skill) => set({ selectedSkill: skill }),
    showItem: (id) => {
      set({ selectedItem: id });
      get().openApp("inventory");
    },
    showSkill: (skill) => {
      set({ selectedSkill: skill });
      get().openApp("skills");
    },
  };
});

/** Phases where the camera is flying. */
export const isFlying = (p: Phase) => p === "ZOOM_IN" || p === "ZOOM_OUT";
/** Phases where the visitor is "inside" the monitor. */
export const isInsideOS = (p: Phase) => p === "DESKTOP" || p === "CHAPTER";
/** The focused (front) window, if any. */
export const topWindow = (w: Win[]) => (w.length ? w[w.length - 1] : undefined);
