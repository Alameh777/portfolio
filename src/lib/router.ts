import { useEffect } from "react";
import { useGame, topWindow, isInsideOS } from "../store/useGame";
import { isAppId, type AppId } from "../os/apps";
import { chapterById } from "../content/profile";

/**
 * Hash routing (spec §2):  #/  ·  #/desktop  ·  #/app/<id>  ·  #/chapter/<id>
 *
 * - The store is the source of truth; the URL follows it.
 * - Going deeper (zoom in, open a window, open a chapter) pushes a history entry.
 * - Going up through the UI (close, Esc, Log off) rewinds history instead of pushing,
 *   so the back button never has to wade through stale entries.
 * - Browser back always means "up one level", whatever URL the popped entry holds.
 *   Forward / a hand-edited hash re-opens what the URL names.
 * - A deep link (someone opens #/chapter/iks) skips the title and lands right there.
 */

type Target =
  | { kind: "room" }
  | { kind: "desktop" }
  | { kind: "app"; app: AppId }
  | { kind: "chapter"; id: string };

type Route = { path: string; depth: number };
type GameSnapshot = ReturnType<typeof useGame.getState>;

export function parseHash(hash: string): Target {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "desktop") return { kind: "desktop" };
  if (parts[0] === "app" && parts[1] && isAppId(parts[1])) return { kind: "app", app: parts[1] };
  if (parts[0] === "chapter" && parts[1] && chapterById(parts[1])) return { kind: "chapter", id: parts[1] };
  return { kind: "room" };
}

/** Where the URL should point for a given state. Depth = how many "back" presses to the room. */
export function routeOf(s: Pick<GameSnapshot, "phase" | "windows" | "chapterId">): Route {
  switch (s.phase) {
    case "ZOOM_IN":
      return { path: "#/desktop", depth: 1 };
    case "DESKTOP": {
      const top = topWindow(s.windows);
      return top ? { path: `#/app/${top.id}`, depth: 1 + s.windows.length } : { path: "#/desktop", depth: 1 };
    }
    case "CHAPTER":
      return { path: `#/chapter/${s.chapterId}`, depth: 2 + s.windows.length };
    default:
      return { path: "#/", depth: 0 };
  }
}

/** Make the state match a URL target. `instant` jumps in without the camera flight. */
function applyTarget(t: Target, instant: boolean) {
  const g = useGame.getState();
  if (t.kind === "room") {
    if (isInsideOS(g.phase)) g.logOff();
    return;
  }
  if (g.phase === "TITLE") {
    if (t.kind === "desktop" && !instant) return g.start();
    g.continueToDesktop();
  }
  if (!isInsideOS(useGame.getState().phase)) return; // booting or mid-flight: nothing to open yet

  const s = useGame.getState();
  if (t.kind === "desktop") {
    if (s.phase === "CHAPTER") s.closeChapter();
    [...useGame.getState().windows].reverse().forEach((w) => s.closeApp(w.id));
  } else if (t.kind === "app") {
    const open = s.windows.findIndex((w) => w.id === t.app);
    if (s.phase === "CHAPTER") s.closeChapter();
    // Opening something already open (going forward/back to it) closes what's on top of it.
    if (open >= 0) useGame.getState().windows.slice(open + 1).reverse().forEach((w) => s.closeApp(w.id));
    s.openApp(t.app);
  } else {
    s.openChapter(t.id);
  }
}

// ── History bookkeeping ─────────────────────────────────────────────────
const KEY = "alamehIdx";
let idx = 0; // our index of the current history entry
let baseIdx = 0; // the entry the page loaded on (going below it would leave the site)
let current: Route = { path: "#/", depth: 0 };
let replaceOnly = 0; // >0 while we apply a URL to the state: just mirror the URL, don't push/pop
let pendingPops = 0; // history.go() calls of ours whose popstate hasn't arrived yet

const entryState = () => ({ [KEY]: idx });

function syncUrl(s: GameSnapshot) {
  const r = routeOf(s);
  if (r.path === current.path && r.depth === current.depth) return;

  if (replaceOnly) {
    history.replaceState(entryState(), "", r.path);
  } else if (r.depth > current.depth) {
    idx += 1;
    history.pushState(entryState(), "", r.path);
  } else if (r.depth < current.depth && idx > baseIdx) {
    const steps = Math.min(current.depth - r.depth, idx - baseIdx);
    pendingPops += 1;
    history.go(-steps); // the popstate handler fixes the URL of the entry we land on
  } else {
    history.replaceState(entryState(), "", r.path);
  }
  current = r;
}

function withReplaceOnly(fn: () => void) {
  replaceOnly += 1;
  try {
    fn();
  } finally {
    replaceOnly -= 1;
  }
}

function onPopState(e: PopStateEvent) {
  const to: number | undefined = e.state?.[KEY];

  if (pendingPops > 0) {
    // one of ours: state already moved, just label the entry we landed on
    pendingPops -= 1;
    idx = to ?? idx;
    history.replaceState(entryState(), "", current.path);
    return;
  }

  withReplaceOnly(() => {
    if (to === undefined) {
      // hand-edited hash or an in-page link: the browser made a new entry
      idx += 1;
      applyTarget(parseHash(location.hash), false);
    } else {
      const delta = to - idx;
      idx = to;
      if (delta < 0) for (let i = 0; i < -delta; i++) useGame.getState().back();
      else if (delta > 0) applyTarget(parseHash(location.hash), false);
    }
  });

  // Mirror where we actually ended up (e.g. back mid-flight is ignored, so re-assert the route).
  const r = routeOf(useGame.getState());
  if (r.depth > 0 && r.path !== location.hash && r.depth > routeDepth(parseHash(location.hash))) {
    idx += 1;
    history.pushState(entryState(), "", r.path);
  } else {
    history.replaceState(entryState(), "", r.path);
  }
  current = r;
}

function routeDepth(t: Target) {
  return t.kind === "room" ? 0 : t.kind === "desktop" ? 1 : t.kind === "app" ? 2 : 3;
}

/** Mount once at the app root. */
export function useHashRouter() {
  useEffect(() => {
    const initial = parseHash(location.hash);
    idx = baseIdx = history.state?.[KEY] ?? 0;
    current = { path: "#/", depth: 0 };
    // Keep a deep link visible in the address bar while booting.
    history.replaceState(entryState(), "", initial.kind === "room" ? "#/" : location.hash);

    let deepLink: Target | null = initial.kind === "room" ? null : initial;
    const unsub = useGame.subscribe((s, prev) => {
      if (deepLink && s.phase === "TITLE" && prev.phase === "BOOT") {
        const t = deepLink;
        deepLink = null;
        // The deep link replaces the landing entry, so "back" leaves the site like any other page.
        withReplaceOnly(() => applyTarget(t, true));
        return;
      }
      if (s.phase === "BOOT") return;
      syncUrl(s);
    });

    window.addEventListener("popstate", onPopState);
    return () => {
      unsub();
      window.removeEventListener("popstate", onPopState);
    };
  }, []);
}
