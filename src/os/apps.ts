// AlamehOS desktop apps (spec §4). Data only, so the store and router can import it.

export const APP_IDS = ["story", "inventory", "skills", "achievements", "profile", "multiplayer", "terminal", "recycle"] as const;
export type AppId = (typeof APP_IDS)[number];

export type AppDef = {
  id: AppId;
  /** Desktop icon label */
  label: string;
  /** Window title */
  title: string;
  icon: string;
  /** Game metaphor */
  metaphor: string;
  /** Window size on the 1280×720 monitor layout */
  size: [number, number];
  /** Which milestone fills it in (placeholder copy until then) */
  arrives?: string;
  /** Body without padding (the app draws edge to edge) */
  flush?: boolean;
};

export const APPS: Record<AppId, AppDef> = {
  story: { id: "story", label: "Story Mode.exe", title: "Story Mode", icon: "🎮", metaphor: "Campaign", size: [900, 560], flush: true },
  inventory: {
    id: "inventory", label: "Inventory", title: "Inventory", icon: "🎒", metaphor: "Loot",
    size: [920, 580], flush: true,
  },
  skills: {
    id: "skills", label: "Skill Tree", title: "Skill Tree", icon: "🌳", metaphor: "Character build",
    size: [1000, 630], flush: true,
  },
  achievements: {
    id: "achievements", label: "Achievements", title: "Achievements", icon: "🏆", metaphor: "Trophies",
    size: [840, 580],
  },
  profile: {
    id: "profile", label: "Player Profile", title: "Player Profile", icon: "📜", metaphor: "Character sheet",
    size: [780, 600],
  },
  multiplayer: {
    id: "multiplayer", label: "Multiplayer", title: "Multiplayer", icon: "📡", metaphor: "Invite to party",
    size: [700, 560],
  },
  terminal: {
    id: "terminal", label: "Terminal", title: "Terminal", icon: "⌨️", metaphor: "Command line",
    size: [700, 440], flush: true,
  },
  recycle: {
    id: "recycle", label: "Recycle Bin", title: "Recycle Bin", icon: "🗑️", metaphor: "Secret",
    size: [720, 520], flush: true,
  },
};

export const isAppId = (s: string): s is AppId => (APP_IDS as readonly string[]).includes(s);

/** Monitor layout: virtual screen resolution and taskbar height. */
export const OS_W = 1280;
export const OS_H = 720;
export const TASKBAR_H = 44;
