import { useGame, isInsideOS } from "../store/useGame";
import { RESUME_PATH } from "../lib/webgl";

/**
 * Spec §2 TITLE corner: sound + "Skip to resume". Shown in the room and during flights;
 * inside the OS the taskbar carries the same two buttons.
 */
export function CornerButtons() {
  const phase = useGame((s) => s.phase);
  const muted = useGame((s) => s.muted);
  const on = !isInsideOS(phase);
  return (
    <nav className={`corner ${on ? "corner--on" : ""}`} aria-label="Quick links" aria-hidden={!on}>
      <button
        className="corner__btn"
        tabIndex={on ? 0 : -1}
        aria-label={muted ? "Sound off. Turn sound on" : "Sound on. Turn sound off"}
        aria-pressed={!muted}
        onClick={() => useGame.getState().toggleMuted()}
      >
        {muted ? "🔇" : "🔊"}
      </button>
      <a className="corner__btn corner__btn--text" href={RESUME_PATH} tabIndex={on ? 0 : -1}>
        ⏭ Skip to resume
      </a>
    </nav>
  );
}
