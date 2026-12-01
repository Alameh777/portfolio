import { useEffect } from "react";
import { useGame, isInsideOS } from "../store/useGame";
import { useAchievements } from "./achievements";
import { ZOOM } from "../scene/cameraKeyframes";
import { prefersReducedMotion } from "./webgl";
import { chime, crtOn, initAudio, keyClick, setMuted, setRoomLevel, ui, whoosh } from "./audio";

/** Wires the sound effects to what happens in the experience. Mount once. */
export function useSound() {
  useEffect(() => {
    setMuted(useGame.getState().muted);

    // audio may only start from a user gesture
    const wake = () => initAudio();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);

    const unsubGame = useGame.subscribe((s, prev) => {
      if (s.muted !== prev.muted) setMuted(s.muted);
      if (s.phase !== prev.phase) {
        const reduced = prefersReducedMotion();
        if (s.phase === "ZOOM_IN" && !reduced) whoosh(ZOOM.inDuration);
        if (s.phase === "ZOOM_OUT" && !reduced) whoosh(ZOOM.outDuration, true);
        if (s.phase === "DESKTOP" && (prev.phase === "ZOOM_IN" || prev.phase === "TITLE")) crtOn();
        setRoomLevel(isInsideOS(s.phase) ? 0.25 : 1);
      }
      if (s.windows.length > prev.windows.length) ui.open();
      else if (s.windows.length < prev.windows.length) ui.close();
      if (s.chapterId && s.chapterId !== prev.chapterId) ui.open();
    });

    const unsubAch = useAchievements.subscribe((s, prev) => {
      if (s.queue.length > prev.queue.length) chime();
    });

    // keyboard clicks in bursts, loosely matching the typing loop
    let alive = true;
    const typeBurst = () => {
      if (!alive) return;
      const n = 2 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) setTimeout(keyClick, i * (70 + Math.random() * 90));
      setTimeout(typeBurst, n * 120 + 250 + Math.random() * 900);
    };
    typeBurst();

    return () => {
      alive = false;
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      unsubGame();
      unsubAch();
    };
  }, []);
}

export { ui };
