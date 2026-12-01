import { useGame } from "../store/useGame";

/** Black crossfade used instead of camera flights when the visitor prefers reduced motion. */
export function Fader() {
  const on = useGame((s) => s.fade);
  return <div className={`fader ${on ? "fader--on" : ""}`} aria-hidden />;
}
