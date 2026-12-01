import { useEffect } from "react";
import { useGame } from "../store/useGame";

/**
 * Native events already consumed by a 3D object (e.g. clicking the avatar to wave),
 * so the "click anywhere to start" handler ignores them.
 */
export const consumedEvents = new WeakSet<Event>();

const IGNORED_KEYS = new Set([
  "Tab", "Shift", "Control", "Alt", "Meta", "CapsLock", "ContextMenu", "OS",
  "F5", "F11", "F12", "PrintScreen", "AudioVolumeUp", "AudioVolumeDown", "AudioVolumeMute",
]);

function isTextField(el: EventTarget | null) {
  return el instanceof HTMLElement && (el.matches("input, textarea, select") || el.isContentEditable);
}

function isInteractive(el: EventTarget | null) {
  return el instanceof HTMLElement && !!el.closest("button, a, input, textarea, select, [contenteditable]");
}

/** Keyboard routing for the state machine. Mount once. */
export function useGlobalKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || IGNORED_KEYS.has(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      // Esc while typing leaves the field instead of closing the window (and losing the text).
      if (e.key === "Escape" && isTextField(e.target)) {
        (e.target as HTMLElement).blur();
        return;
      }
      // Let Enter/Space activate a focused button instead of also counting as "any key".
      if ((e.key === "Enter" || e.key === " ") && isInteractive(e.target)) return;

      const g = useGame.getState();
      switch (g.phase) {
        case "TITLE":
          // arrows don't start the zoom (they're how the Konami code begins); neither do its B/A
          if (e.key !== "Escape" && !e.key.startsWith("Arrow") && !consumedEvents.has(e)) g.start();
          break;
        case "ZOOM_IN":
        case "ZOOM_OUT":
          g.requestSkip();
          break;
        case "DESKTOP":
        case "CHAPTER":
          if (e.key === "Escape") g.back();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Click/tap on the 3D view (not on overlay buttons). */
export function handleSceneClick(e: MouseEvent) {
  if (consumedEvents.has(e)) return;
  const g = useGame.getState();
  if (g.phase === "TITLE") g.start();
  else if (g.phase === "ZOOM_IN" || g.phase === "ZOOM_OUT") g.requestSkip();
}
