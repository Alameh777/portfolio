import { useGame } from "../store/useGame";

const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** "PRESS ANY KEY TO START" over the room (spec §2: TITLE). */
export function TitleOverlay() {
  const phase = useGame((s) => s.phase);
  const hasPlayed = useGame((s) => s.hasPlayed);
  const returning = useGame((s) => s.returning);
  const visible = phase === "TITLE";
  const verb = coarse ? "TAP" : "PRESS ANY KEY";

  return (
    <div className={`title ${visible ? "title--on" : ""}`} aria-hidden={!visible}>
      <div className="title__top">
        <h1 className="title__name">MOHAMMAD ALAMEH</h1>
        <p className="title__role">Full-Stack Software Engineer · Co-Founder @ IKS</p>
      </div>

      <div className="title__prompt">
        {hasPlayed ? (
          <>
            <p className="pixel">THANKS FOR PLAYING</p>
            <p className="pixel pixel--small blink">{verb} TO RE-ENTER</p>
          </>
        ) : (
          <p className="pixel blink">{verb} TO START</p>
        )}
        {returning && !hasPlayed && (
          <button
            className="btn"
            tabIndex={visible ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              useGame.getState().continueToDesktop();
            }}
          >
            ▶ Continue
          </button>
        )}
      </div>

      <p className="title__hint">psst: {coarse ? "tap" : "click"} me to say hi</p>
    </div>
  );
}
